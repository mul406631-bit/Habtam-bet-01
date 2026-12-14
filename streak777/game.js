'use strict';
/* Streak 777 - REAL betting. This file decides NOTHING: every spin (base spin + each free spin), the reel stops, the winning lines, the payout and the balance
   come from the server round through window.parent.__s7Host (kdm_streak777.js -> /games/slot_17/round/start + /action).
   No local balance, no random result, no fake jackpot, no thunder wild boost, no streak multiplier, no fake winners.
   Randomness below is blur filler on the spinning reels only. Win Streak is a display counter only (it never changes a payout). */
(()=>{
const H=(()=>{try{return window.parent&&window.parent!==window&&window.parent.__s7Host}catch(e){return null}})();
if(!H){document.body.innerHTML='<div style="color:#fff;font:700 24px Arial;padding:40px">Open Streak 777 from the Tolo Birr lobby.</div>';return}
const BOOT=H.boot,T0=BOOT.table||null,BETS=BOOT.bets.slice(),LN=BOOT.lines||[[1,1,1,1,1],[0,0,0,0,0],[2,2,2,2,2],[0,1,2,1,0],[2,1,0,1,2],[0,0,1,2,2],[2,2,1,0,0],[1,0,0,0,1],[1,2,2,2,1],[0,1,1,1,0]];
const FSM=(T0&&T0.fs_mult)||2,FSN=(T0&&T0.free_spins)||8,LINES=LN;
const IW=1672,IH=941,cv=document.getElementById('cv'),g=cv.getContext('2d');cv.width=IW;cv.height=IH;
const $=s=>document.querySelector(s),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const RM=matchMedia('(prefers-reduced-motion:reduce)').matches,fmt=n=>Number(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}),lerp=(a,b,t)=>a+(b-a)*t;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const S={bal:0,balShow:0,bet:BOOT.defaultBet,auto:0,turbo:false,sound:true,state:'idle',busy:false,fsN:0,fsIdx:0,streak:0,lastWin:0,hold:null,holdT:0,press:null,pressT:0,ant:false,qs:false};
const tg=(()=>{try{return window.parent.Telegram.WebApp}catch(e){return null}})();
let ac;const A=()=>ac||(ac=new(window.AudioContext||window.webkitAudioContext)());addEventListener('pointerdown',()=>{try{A().resume()}catch(e){}},{once:true});
function tone(f,d,ty,v,fe,dl){try{const a=A(),o=a.createOscillator(),q=a.createGain(),n=a.currentTime+(dl||0);o.type=ty||'sine';o.frequency.setValueAtTime(f,n);if(fe)o.frequency.exponentialRampToValueAtTime(fe,n+d);q.gain.setValueAtTime(v||.06,n);q.gain.exponentialRampToValueAtTime(.0001,n+d);o.connect(q).connect(a.destination);o.start(n);o.stop(n+d)}catch(e){}}
function noise(d,f,v){try{const a=A(),n=a.sampleRate*d,b=a.createBuffer(1,n,a.sampleRate),c=b.getChannelData(0);for(let i=0;i<n;i++)c[i]=(Math.random()*2-1)*Math.pow(1-i/n,2);const s=a.createBufferSource(),q=a.createGain(),fl=a.createBiquadFilter();fl.type='lowpass';fl.frequency.value=f;q.gain.value=v;s.buffer=b;s.connect(fl).connect(q).connect(a.destination);s.start()}catch(e){}}
function sfx(k){if(!S.sound)return;if(k==='tap')tone(520,.06,'square',.03);else if(k==='spin')tone(200,.5,'sawtooth',.03,600);else if(k==='stop')tone(110,.12,'sine',.12,60);else if(k==='tick')tone(1300,.03,'square',.02);
 else if(k==='win')[523,659,784,1047].forEach((f,i)=>tone(f,.2,'triangle',.07,0,i*.07));else if(k==='big')[392,523,659,784,1047,1319,1568,2093].forEach((f,i)=>tone(f,.3,'triangle',.09,0,i*.07));
 else if(k==='thunder'){[1319,1568,2093,2637].forEach((f,i)=>tone(f,.25,'sine',.06,0,i*.05));tone(160,.4,'sine',.12,80)}else if(k==='scatter')[880,1100,1320].forEach((f,i)=>tone(f,.25,'sine',.08,0,i*.1));else if(k==='drum')for(let i=0;i<14;i++)tone(120+i*10,.05,'triangle',.05,0,i*.07)}
let musT=null,chordI=0;const CHD=[[220,261.6,329.6],[174.6,220,261.6],[261.6,329.6,392],[196,246.9,293.7]];
function pad(){if(!S.sound||!ac)return;const ch=CHD[chordI++%4];ch.forEach(f=>{try{const a=A(),o=a.createOscillator(),q=a.createGain(),n=a.currentTime;o.type='sine';o.frequency.value=f;q.gain.setValueAtTime(.0001,n);q.gain.linearRampToValueAtTime(.022,n+.8);q.gain.linearRampToValueAtTime(.0001,n+2.6);o.connect(q).connect(a.destination);o.start(n);o.stop(n+2.7)}catch(e){}});if(Math.random()<.7)tone(ch[2]*2*(Math.random()<.5?1:1.5),.8,'triangle',.012,0,.4+Math.random()*1.2)}
addEventListener('pointerdown',()=>{if(!musT)musT=setInterval(pad,2400)},{once:true});
const hap=()=>{try{tg&&tg.HapticFeedback?tg.HapticFeedback.impactOccurred('light'):navigator.vibrate&&navigator.vibrate(15)}catch(e){}};
const NAME2IDX={seven:0,bar:1,star:2,bell:3,cherry:4,plum:5,wild:6,melon:7,grapes:8,orange:9,crown:10};
const AS={bg:'assets/bg.jpg',king:'assets/host_big.png',s0:'assets/seven.png',s1:'assets/bar.png',s2:'assets/star.png',s3:'assets/bell.png',s4:'assets/cherry.png',s5:'assets/plum.png',s6:'assets/w777.png',s7:'assets/melon.png',s8:'assets/grapes.png',s9:'assets/orange.png',s10:'assets/crown.png'};
const toIdx=gr=>gr.map(col=>col.map(n=>{const i=NAME2IDX[n];if(i===undefined)throw new Error('bad symbol');return i}));
const sumOf=ws=>(ws||[]).reduce((a,w)=>a+(Number(w.amount)||0),0);
const pay=(s,n)=>T0&&T0.pay&&T0.pay[s]?Number(T0.pay[s][n])/10:0;   /* table is x LINE bet; 10 lines -> x total bet */
const xf=m=>m>=100?String(Math.round(m)):m>=10?m.toFixed(1).replace(/\.0$/,''):String(+m.toFixed(2));
let T=0;
const IMG={};let left=0;for(const k in AS){left++;const i=new Image();i.onload=()=>{if(--left===0)start()};i.onerror=()=>{if(--left===0)start()};i.src=AS[k];IMG[k]=i}
let rot=false,sc=1;
function layout(){const w=innerWidth,h=innerHeight;rot=w/h<.9;sc=Math.min((rot?h:w)/IW,(rot?w:h)/IH);cv.style.width=IW*sc+'px';cv.style.height=IH*sc+'px';cv.style.transform='translate(-50%,-50%)'+(rot?' rotate(90deg)':'')}
function toImg(e){const vx=e.clientX-innerWidth/2,vy=e.clientY-innerHeight/2,u=rot?vy:vx,v=rot?-vx:vy;return[u/sc+IW/2,v/sc+IH/2]}
addEventListener('resize',layout);
/* ---- slot model (display only) ---- */
const COLX=[[385,562],[568,748],[754,932],[938,1112],[1120,1310]],CXc=[475,655,845,1030,1215],ROW=[471,590,708],CH=118,SSC=[.95,1,.95,.95,.95,.92,.8,.95,.92,.95,1];
const WT={0:2,1:3,2:2,3:4,4:7,5:7,6:2,7:8,8:8,9:8,10:3},POOL=[];for(const k in WT)for(let i=0;i<WT[k];i++)POOL.push(+k);
const LC=['#ffe44d','#4dd0ff','#ff6ab0','#7dff7d','#ff9a3a','#c08aff','#ff5a5a','#5affd0','#fff','#ffd0a0'];
const rnd=()=>POOL[Math.random()*POOL.length|0];
const reels=CXc.map(()=>({o:0,v:0,st:'idle',t:0,cells:[0,1,3,4,5],stopAt:0,out:[0,0,0],wrapped:false}));
reels.forEach(r=>r.cells=[rnd(),rnd(),rnd(),rnd(),rnd()]);
let BUL=[],W2=null,winT=0,lineT=0,BN=[],FT=[],P=[],flash=0,shake=0,joy=0,bolts=[],ambT=2,tickT=0,AMB=[],stopped=0,rows=[],goldM,sh,shg,stopCb=null,spinStartT=0,lastGrid=null,winFlash=0;
const JP=[{lab:'5 SEVENS',c:['#ff3a1a','#a00010'],px:1424,pw:152,val:()=>fmt(S.bet*pay('e',5))+' Br'},{lab:'5 BARS',c:['#b04aff','#5a0a8a'],px:1426,pw:150,val:()=>fmt(S.bet*pay('d',5))+' Br'},{lab:'5 CHERRIES',c:['#3a7aff','#0a2a9a'],px:1410,pw:172,val:()=>fmt(S.bet*pay('c',5))+' Br'},{lab:'FREE SPINS',c:['#2ad03a','#0a6a14'],px:1430,pw:142,val:()=>FSN+' × '+FSM}];
const rr=(x,y,w,h,r)=>{g.beginPath();g.roundRect(x,y,w,h,r)};
function txt(s,x,y,size,al,fill,stroke){g.font=`800 ${size}px "Baloo 2","Arial Rounded MT Bold",system-ui`;g.textAlign=al||'left';g.textBaseline='middle';g.lineJoin='round';g.lineWidth=size*.16;g.strokeStyle=stroke||'#4a2200';g.strokeText(s,x,y);if(fill)g.fillStyle=fill;else{const q=g.createLinearGradient(0,y-size/2,0,y+size/2);q.addColorStop(0,'#fff9b0');q.addColorStop(.5,'#ffe44d');q.addColorStop(1,'#ffb300');g.fillStyle=q}g.fillText(s,x,y)}
function patch(x,y,w,h,sx){g.drawImage(IMG.bg,sx,y,3,h,x,y,w,h)}

function fitdummy(){}
function bolt(x0,y0,x1,y1,al,w){const pts=[[x0,y0]];const seg=10;for(let i=1;i<seg;i++){const t=i/seg;pts.push([lerp(x0,x1,t)+(Math.random()-.5)*24*(1-Math.abs(t-.5)),lerp(y0,y1,t)+(Math.random()-.5)*20])}pts.push([x1,y1]);g.save();g.globalCompositeOperation='lighter';g.lineJoin='round';g.lineCap='round';
 [[18*w,'rgba(255,170,40,.25)'],[8*w,'rgba(255,215,110,.6)'],[3*w,'rgba(255,255,235,.95)']].forEach(a=>{g.globalAlpha=al;g.strokeStyle=a[1];g.lineWidth=a[0];g.beginPath();pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.stroke()});g.restore()}
function drawSym(s,x,y,c,row,sp,winSet,dim){const im=IMG['s'+s],k=SSC[s];let w=im.width*k,h=im.height*k,al=1;const win=winSet&&winSet.has(c*3+row);if(win){const p=1+.07*Math.sin(T*9);w*=p;h*=p}else if(dim)al=.45;g.globalAlpha=al;
 if(sp>1200){g.globalAlpha=al*.5;g.drawImage(im,x-w/2,y-h/2-sp*.01,w,h);g.drawImage(im,x-w/2,y-h/2+sp*.01,w,h)}else{if(win){g.save();g.shadowColor='#ffe066';g.shadowBlur=26;g.drawImage(im,x-w/2,y-h/2,w,h);g.restore()}else g.drawImage(im,x-w/2,y-h/2,w,h)}if(sp<1200){const ph=(T*.5+c*1.3+row*.7+s)%4;if(s===2){g.save();g.globalCompositeOperation='lighter';const rg=g.createRadialGradient(x,y,5,x,y,w*.6);rg.addColorStop(0,`rgba(255,225,120,${.18+.15*Math.sin(T*4+c)})`);rg.addColorStop(1,'rgba(255,200,60,0)');g.fillStyle=rg;g.fillRect(x-w,y-w,w*2,w*2);g.restore()}else if([0,2,3,6,10].includes(s)&&ph<.35){const k=Math.sin(ph/.35*Math.PI),sz=22*k;g.save();g.globalCompositeOperation='lighter';g.fillStyle='rgba(255,255,255,.9)';const gx=x-w*.18,gy=y-h*.22;g.fillRect(gx-sz,gy-1.5,sz*2,3);g.fillRect(gx-1.5,gy-sz,3,sz*2);g.restore()}}g.globalAlpha=1}
function drawReel(c){const R=reels[c],x0=COLX[c][0],x1=COLX[c][1];g.save();g.beginPath();g.rect(x0,418,x1-x0,352);g.clip();
 const q=g.createLinearGradient(0,418,0,770);q.addColorStop(0,'#d6c19b');q.addColorStop(.5,'#f4ead2');q.addColorStop(1,'#c9ae84');g.fillStyle=q;g.fillRect(x0,418,x1-x0,352);
 const cx=(x0+x1)/2,rg=g.createRadialGradient(cx,610,10,cx,610,210);rg.addColorStop(0,S.ant&&c>=3?'rgba(255,120,60,.4)':'rgba(255,245,210,.35)');rg.addColorStop(1,'rgba(255,240,200,0)');g.fillStyle=rg;g.fillRect(x0,418,x1-x0,352);
 const sp=R.st==='spin'?R.v:0,winSet=S.state==='win'&&W2?W2.cells:null,dim=winSet&&winSet.size>0;for(let k=0;k<5;k++)drawSym(R.cells[k],CXc[c],ROW[0]+(k-1)*CH+R.o,c,k-1,sp,winSet,dim);const sh1=g.createLinearGradient(0,418,0,770);sh1.addColorStop(0,'rgba(70,35,0,.5)');sh1.addColorStop(.2,'rgba(70,35,0,0)');sh1.addColorStop(.8,'rgba(70,35,0,0)');sh1.addColorStop(1,'rgba(70,35,0,.5)');g.fillStyle=sh1;g.fillRect(x0,418,x1-x0,352);const sh2=g.createLinearGradient(x0,0,x1,0);sh2.addColorStop(0,'rgba(70,35,0,.3)');sh2.addColorStop(.12,'rgba(70,35,0,0)');sh2.addColorStop(.88,'rgba(70,35,0,0)');sh2.addColorStop(1,'rgba(70,35,0,.3)');g.fillStyle=sh2;g.fillRect(x0,418,x1-x0,352);g.restore()}
function updReels(dt){reels.forEach((r,i)=>{if(r.st==='spin'){let w=false;if(r.t0<.14){r.t0+=dt;r.o=r.t0>=.14?0:-16*Math.sin(Math.PI*r.t0/.14);r.v=0}else{r.t0+=dt;r.v=2700*Math.min(1,(r.t0-.14)/.22);r.o+=r.v*dt}while(r.o>=CH){r.o-=CH;r.cells.unshift(rnd());r.cells.pop();w=true;if(S.sound&&r.v>1200&&Math.random()<.1)tone(170+Math.random()*70,.03,'square',.01)}
  if(w&&T>=r.stopAt){r.cells=[r.out[0],r.out[1],r.out[2],rnd(),rnd()];r.o=0;r.st='land';r.t=0}}
 else if(r.st==='land'){r.t+=dt;const k=Math.min(1,r.t/.3),c1=1.5,x=k-1,e=1+(c1+1)*x*x*x+c1*x*x;r.o=CH*e;if(k>=1){r.cells.unshift(rnd());r.cells.pop();r.o=0;r.st='idle';stopped++;tone(90+i*14,.14,'sine',.12,50);tone(500+i*80,.05,'triangle',.03);shake=Math.max(shake,.3);if(navigator.vibrate)try{navigator.vibrate(8)}catch(e){}if(r.cells.slice(1,4).includes(2)){sfx('scatter');P.push(...[...Array(8)].map(()=>({x:CXc[i],y:560,vx:(Math.random()-.5)*400,vy:-Math.random()*300,l:.8,ml:.8,sp:1,s:10+Math.random()*10})))}if(stopped===5){const f=stopCb;stopCb=null;if(f)f()}}}})}
function coinBurst(n){for(let i=0;i<n;i++)P.push({x:845+(Math.random()-.5)*300,y:560,vx:(Math.random()-.5)*1000,vy:-500-Math.random()*900,l:2.4,ml:2.4,g:1900,k:'c',w:12+Math.random()*10,ph:Math.random()*6})}
/* ---- round (the server decides everything) ---- */
function startReels(){spinStartT=T;stopped=0;reels.forEach(r=>{r.st='spin';r.v=0;r.t0=0;r.stopAt=Infinity;r.wrapped=false});sfx('spin');hap()}
function runReels(grid){if(!reels.some(r=>r.st!=='idle'))startReels();lastGrid=grid;
 S.ant=grid.slice(0,3).reduce((a,c)=>a+c.filter(s=>s===2).length,0)>=2;
 const tb=S.turbo?.45:.95,sg=S.turbo?.14:.34,base=Math.max(T,spinStartT+tb);
 reels.forEach((r,i)=>{r.out=grid[i].slice();r.stopAt=base+i*sg+(S.ant&&i===3?(S.turbo?.4:.9):0)+(S.ant&&i===4?(S.turbo?.8:1.8):0);if(S.qs)r.stopAt=Math.min(r.stopAt,T+.04+i*.06)});
 return new Promise(res=>{stopCb=res}).then(()=>{S.ant=false})}
function quickStop(){S.qs=true;reels.forEach((r,i)=>{if(r.st==='spin'&&isFinite(r.stopAt))r.stopAt=Math.min(r.stopAt,T+.04+i*.06)})}
function clearWin(){W2=null;S.state='idle';S.lastWin=0}
async function celebrate(wins,amount){
 const cells=new Set(),lines=[];(wins||[]).forEach(w=>{(w.cells||[]).forEach(c=>cells.add(c[0]*3+c[1]));if(w.line>=0)lines.push({li:w.line,n:w.count})});
 W2={lines,cells,total:amount};lineT=0;S.lastWin=amount;S.state='win';const x=amount/S.bet;
 if(x>=50){BN.push({txt:'EPIC WIN',sub:'x'+x.toFixed(0),amt:amount,l:4.5,t:0});sfx('big');flash=1;shake=1;coinBurst(90);bolts.push({x0:800,y0:-10,x1:840,y1:560,l:.4})}
 else if(x>=15){BN.push({txt:'MEGA WIN',sub:'x'+x.toFixed(0),amt:amount,l:3.6,t:0});sfx('big');flash=1;shake=.7;coinBurst(60)}
 else if(x>=5){BN.push({txt:'BIG WIN',sub:'x'+x.toFixed(1),amt:amount,l:3,t:0});sfx('big');flash=.7;coinBurst(35)}else sfx('win');
 joy=Math.min(1.6,.5+x/10);
 if(x>=5)[...cells].slice(0,6).forEach((ci,k)=>setTimeout(()=>{bolts.push({x0:712,y0:124,x1:CXc[ci/3|0],y1:ROW[ci%3],l:.3,hand:1});if(k===0)sfx('thunder')},k*140));
 await sleep(x>=5?3000:1800)}
async function spin(){
 if(S.busy){quickStop();return false}
 if(modalOpen())return false;
 if(S.bal<S.bet-1e-9){toast('Not enough balance');stopAuto();return false}
 S.busy=true;S.qs=false;clearWin();const before=S.bal;S.bal=before-S.bet;startReels();
 let ok=true,payout=0;
 try{
  const res=await H.spin(S.bet);                                   /* the server round: RNG, payout, balance */
  if(!res||!res.grid||res.grid.length!==5)throw new Error('bad server grid');
  const cap=Number(res.win)||0;let run=0;
  await runReels(toIdx(res.grid));await sleep(200);
  const baseSum=Math.min(cap,sumOf(res.wins));
  if(baseSum>0){run=baseSum;S.bal=before-S.bet+run;await celebrate(res.wins,baseSum)}
  else if(res.scatters===2)toast('So close! One more star!');
  if(res.freeSpins&&res.freeSpins.length){
   const n=res.freeSpins.length;clearWin();BN.push({txt:'FREE SPINS',sub:'+'+n+' spins  -  wins x'+FSM,amt:0,l:3,t:0,noamt:1});sfx('big');flash=1;coinBurst(30);await sleep(2200);
   S.fsN=n;
   for(let i=0;i<n;i++){const f=res.freeSpins[i];S.fsIdx=i+1;clearWin();await runReels(toIdx(f.grid));await sleep(150);
    const fw=Math.max(0,Math.min(Number(f.win)||0,cap-run));
    if(fw>0){run+=fw;S.bal=before-S.bet+run;await celebrate(f.wins,fw)}else await sleep(450)}
   S.fsN=0;clearWin();
   if(cap>0){BN.push({txt:'FREE SPINS DONE',sub:'Total win',amt:cap,l:3.5,t:0});sfx('big');await sleep(2800)}
  }
  clearWin();payout=cap;
  const nb=Number(res.balance);S.bal=isFinite(nb)?nb:before-S.bet+payout;
  S.streak=payout>0?S.streak+1:0;
  if(payout>0)loadWL();
 }catch(e){ok=false;stopAuto();S.fsN=0;clearWin();
  try{if(reels.some(r=>r.st!=='idle')){S.qs=true;await runReels(lastGrid||[[4,9,8],[8,4,9],[9,8,4],[4,9,8],[8,4,9]])}}catch(_){}
  const m=String((e&&e.message)||e);toast(/insufficient/i.test(m)?'Not enough balance':m.slice(0,80));
  try{const b=await H.balance();S.bal=Number(b.balance)||0}catch(_){S.bal=before}}
 S.busy=false;S.qs=false;
 if(ok&&S.auto>0){S.auto--;if(S.auto>0&&!document.hidden){await sleep(payout>0?1500:600);if(S.auto>0&&!S.busy)spin()}else stopAuto()}
 return ok}
function stopAuto(){S.auto=0}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopAuto()});
/* ---- recent winners (real /wins/recent) ---- */
async function loadWL(){try{const w=await H.recent();const n=(w||[]).slice(0,5).map(x=>[String(x.name||'Player').slice(0,14),Number(x.amount)||0]);if(n.length&&(!rows.length||rows[0][0]!==n[0][0]||rows[0][1]!==n[0][1]))winFlash=1;rows=n}catch(e){}}
/* ---- dom modal + toast ---- */
const M=$('#modal'),ACT={};let tt0;
function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('show');clearTimeout(tt0);tt0=setTimeout(()=>e.classList.remove('show'),1800)}
function modal(h){M.innerHTML='<div class="box">'+h+'<button class="x">Close</button></div>';M.classList.add('show')}
const modalOpen=()=>M.classList.contains('show');
M.onclick=e=>{if(e.target===M||e.target.classList.contains('x')){M.classList.remove('show');return}const a=e.target.closest&&e.target.closest('[data-act]');if(a&&ACT[a.dataset.act])ACT[a.dataset.act]()};
const guard=()=>{if(S.busy){toast('Wait for the spin to finish');return true}return false};
const rowHtml=(k,s)=>'<div class="prow"><img src="assets/'+k+'.png" alt=""><span>×'+xf(pay(s,3))+' · ×'+xf(pay(s,4))+' · ×'+xf(pay(s,5))+'</span></div>';
function paytable(){if(!T0||!T0.pay){modal('<h2>Paytable</h2><p>Not available right now.</p>');return}
 modal('<h2>Paytable</h2><p>5 reels · 10 lines. 3, 4 or 5 matching symbols from the left win. Wins are × your total bet (3 · 4 · 5 symbols).</p>'+rowHtml('seven','e')+rowHtml('bar','d')+rowHtml('cherry','c')+rowHtml('grapes','b')+rowHtml('orange','a')+
  '<div class="prow"><img src="assets/w777.png" alt=""><span>777 WILD · reels 2-4 · substitutes for every symbol except the star</span></div>'+
  '<div class="prow"><img src="assets/star.png" alt=""><span>STAR · anywhere · ×'+xf(Number(T0.scatter['3']))+' · ×'+xf(Number(T0.scatter['4']))+' · ×'+xf(Number(T0.scatter['5']))+'</span></div>'+
  '<p>3 or more stars = '+FSN+' FREE SPINS, every line win ×'+FSM+'.</p>')}
function help(){modal('<h2>How to play</h2><p>1. Pick your bet. 2. Press Spin. Every spin is a real round decided by the server; your balance is your real wallet.</p><p>3 or more stars anywhere start '+FSN+' free spins with all line wins ×'+FSM+'. No extra bet is taken during free spins.</p><p>WIN STREAK counts your consecutive winning spins. It is just a counter and never changes a payout.</p><p>Auto Play runs up to 25 spins and stops when your balance runs out.</p>')}
function fsc(){try{tg.requestFullscreen()}catch(e){try{window.parent.document.documentElement.requestFullscreen()}catch(e2){}}M.classList.remove('show')}
function goWallet(){if(guard())return;stopAuto();H.openWallet()}
function goBack(){if(guard())return;stopAuto();H.exit()}
Object.assign(ACT,{paytable,help,fsc,goWallet,goBack});
const menu=()=>modal('<h2>☰ Menu</h2><div class="mrow" data-act="paytable">Paytable <span>›</span></div><div class="mrow" data-act="help">How to play <span>›</span></div><div class="mrow" data-act="fsc">Fullscreen <span>⛶</span></div><div class="mrow" data-act="goWallet">Wallet <span>›</span></div><div class="mrow" data-act="goBack">Back to lobby <span>‹</span></div>');
/* ---- controls ---- */
const BT={add:[900,28,56,52],rank:[1128,14,125,100],bonus:[1266,14,120,100],snd:[1398,14,122,100],menu:[1536,14,120,100],turbo:[566,22,52,52],minus:[30,845,72,62],plus:[357,845,72,62],auto:[1100,800,165,118],max:[1278,800,160,118],spin:[1446,790,222,130],c1:[469,801,112,112],c5:[594,801,112,112],c10:[717,801,112,112],c50:[840,801,112,112],c100:[962,801,112,112]};
const hit=(k,p)=>{const r=BT[k];return p[0]>=r[0]&&p[0]<=r[0]+r[2]&&p[1]>=r[1]&&p[1]<=r[1]+r[3]};
const idleUI=()=>!S.busy&&S.auto===0;
function setBet(v){if(!idleUI()||BETS.indexOf(v)<0)return;S.bet=v}
function betStep(d){if(!idleUI())return;let i=BETS.indexOf(S.bet);if(i<0)i=0;S.bet=BETS[Math.max(0,Math.min(BETS.length-1,i+d))]}
function press(e){if(modalOpen())return;const p=toImg(e);
 for(const n in BT)if(hit(n,p)){S.press=n;S.pressT=.15;sfx('tap');
  if(n==='spin')spin();
  else if(n==='minus'||n==='plus'){S.hold=n;S.holdT=.4;betStep(n==='plus'?1:-1)}
  else if(n==='auto'){if(S.auto>0){stopAuto();toast('Auto Play stopped')}else if(!S.busy){S.auto=25;spin()}}
  else if(n==='max'){if(idleUI()){let b=BETS[0];for(const x of BETS)if(x<=S.bal+1e-9)b=x;S.bet=b}}
  else if(n==='turbo')S.turbo=!S.turbo;else if(n==='snd')S.sound=!S.sound;
  else if(n==='add')goWallet();else if(n==='rank'){if(!guard()){stopAuto();H.exit('leaderboard')}}
  else if(n==='bonus')modal('<h2>🎁 Bonuses</h2><p>3 or more stars anywhere = '+FSN+' FREE SPINS with every line win ×'+FSM+'. No extra bet is taken during free spins.</p>');
  else if(n==='menu')menu();else if(n[0]==='c')setBet(+n.slice(1));return}}
function fit(s,x,y,size,fill,stroke,maxw){g.font='800 '+size+'px "Arial Rounded MT Bold","Trebuchet MS",system-ui';let sz=size;while(sz>12&&g.measureText(s).width*(sz/size)>maxw)sz-=1;txt(s,x,y,sz,'center',fill||undefined,stroke||undefined)}
function render(dt){
 g.save();if(shake>0&&!RM){g.translate((Math.random()-.5)*10*shake,(Math.random()-.5)*10*shake);shake=Math.max(0,shake-dt*2)}
 g.drawImage(IMG.bg,0,0);
 g.save();g.globalCompositeOperation='lighter';
 [[.0,.55,360],[.5,.62,420],[.9,.5,380]].forEach((m,i)=>{const x=((m[0]*IW+T*(10+i*6))%(IW+800))-400,y=m[1]*IH,q=g.createRadialGradient(x,y,10,x,y,m[2]);q.addColorStop(0,'rgba(255,210,120,.10)');q.addColorStop(1,'rgba(255,210,120,0)');g.fillStyle=q;g.fillRect(x-m[2],y-m[2],m[2]*2,m[2]*2)});
 {const q=g.createRadialGradient(380,230,20,380,230,380);q.addColorStop(0,`rgba(255,200,90,${.07+.05*Math.sin(T*1.6)})`);q.addColorStop(1,'rgba(255,200,90,0)');g.fillStyle=q;g.fillRect(0,0,800,400)}
 for(let i=0;i<3;i++){g.save();g.translate(930+(i-1)*260,-30);g.rotate(Math.sin(T*.4+i*2)*.15+(i-1)*.25);const q=g.createLinearGradient(0,0,0,800);q.addColorStop(0,'rgba(255,240,180,.09)');q.addColorStop(1,'rgba(255,240,180,0)');g.fillStyle=q;g.beginPath();g.moveTo(-30,0);g.lineTo(30,0);g.lineTo(150,800);g.lineTo(-150,800);g.fill();g.restore()}
 AMB.forEach(d=>{d.y-=d.v*dt;d.x+=Math.sin(T+d.p)*.3;if(d.y<-10){d.y=IH+10;d.x=Math.random()*IW}g.fillStyle=`rgba(255,220,120,${(.35+.35*Math.sin(T*2+d.p))*.8})`;g.beginPath();g.arc(d.x,d.y,d.r,0,6.3);g.fill()});
 g.restore();
 /* sky bolts */
 ambT-=dt;if(ambT<=0){ambT=.4+Math.random()*1.1;const dm=Math.random()<.35,zx=dm?1530+(Math.random()-.5)*150:Math.random()<.5?Math.random()*340:1340+Math.random()*320,zy=dm?650+(Math.random()-.5)*110:560+Math.random()*220;for(let i=0;i<5;i++)P.push({x:zx+(Math.random()-.5)*120,y:zy+(Math.random()-.5)*80,vx:0,vy:-12,l:.9,ml:.9,sp:1,s:14+Math.random()*14})}
 bolts.forEach(b=>{b.l-=dt;if(b.l>0)bolt(b.x0,b.y0,b.x1,b.y1,Math.min(1,b.l*5)*(.6+.4*Math.random()),b.hand?.6:1)});bolts=bolts.filter(b=>b.l>0);
 /* host */
 {const e=Math.sin(T*1.5);g.save();g.beginPath();g.rect(0,0,IW,388);g.clip();g.translate(1000,389);g.scale(1+.004*e,1+.007*e);g.rotate(Math.sin(T*.8)*.002);g.translate(-1000,-389-joy*Math.abs(Math.sin(T*9))*8);g.drawImage(IMG.king,712,10);
  g.globalCompositeOperation='lighter';const gl=(x,y,r,a,c)=>{const q=g.createRadialGradient(x,y,1,x,y,r);q.addColorStop(0,`rgba(${c||'255,210,110'},${a})`);q.addColorStop(1,'rgba(255,170,60,0)');g.fillStyle=q;g.fillRect(x-r,y-r,r*2,r*2)};
  gl(1040,50,40,.25+.2*Math.sin(T*3));gl(952,200,22,.25+.2*Math.sin(T*4+1),'255,120,120');gl(1058,232,22,.25+.2*Math.sin(T*4+2),'255,120,120');gl(808,188,70,.18+.16*Math.sin(T*3)+(S.busy?.15:0),'255,140,90');g.restore()}
 /* reels */
 for(let c=0;c<5;c++)drawReel(c);{g.save();g.beginPath();g.rect(395,418,925,352);g.clip();const sx=((T*170)%2600)-600,q=g.createLinearGradient(sx,418,sx+240,770);q.addColorStop(0,'rgba(255,255,255,0)');q.addColorStop(.5,'rgba(255,255,255,.075)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(395,418,925,352);g.restore()}{g.save();g.globalCompositeOperation='lighter';BUL.forEach((b,i)=>{const on=((i/2-T*9)%8+8)%8<3?1:.3,q=g.createRadialGradient(b[0],b[1],1,b[0],b[1],16);q.addColorStop(0,`rgba(255,240,170,${.8*on})`);q.addColorStop(1,'rgba(255,200,80,0)');g.fillStyle=q;g.fillRect(b[0]-16,b[1]-16,32,32)});g.restore()}
 if(S.fsN>0){g.fillStyle='rgba(120,60,255,.10)';g.fillRect(395,418,925,352)}
 if(S.state==='win'&&W2&&W2.lines.length){const l=W2.lines[Math.floor(lineT/.9)%W2.lines.length];g.save();g.strokeStyle=LC[l.li];g.lineWidth=9;g.lineJoin='round';g.shadowColor=LC[l.li];g.shadowBlur=20;g.globalAlpha=.85;g.beginPath();for(let c=0;c<5;c++){const x=CXc[c],y=ROW[LINES[l.li][c]];c?g.lineTo(x,y):g.moveTo(x,y)}g.stroke();g.restore()}
 /* win pill + fs pill */
 if(S.state==='win'&&S.lastWin>0){const s='WIN '+fmt(S.lastWin)+' Br';g.font='800 30px "Arial Rounded MT Bold","Trebuchet MS",system-ui';const w=Math.max(260,g.measureText(s).width+50);g.fillStyle='rgba(10,16,70,.9)';rr(845-w/2,372,w,46,23);g.fill();g.strokeStyle='#ffd23f';g.lineWidth=3;g.stroke();txt(s,845,396,30,'center')}
 if(S.fsN>0){g.fillStyle='rgba(90,30,200,.92)';rr(655,370,380,40,20);g.fill();g.strokeStyle='#d7a8ff';g.lineWidth=3;g.stroke();txt('FREE SPIN '+S.fsIdx+' / '+S.fsN+'  -  x'+FSM,845,391,26,'center','#fff','#3a0a80')}
 if(S.streak>0){g.fillStyle='rgba(200,40,20,.92)';rr(395,372,200,40,20);g.fill();g.strokeStyle='#ffd23f';g.lineWidth=3;g.stroke();txt('WIN STREAK '+S.streak,495,392,24,'center','#fff','#600')}
 if(S.ant&&S.busy){g.save();g.strokeStyle=`rgba(255,120,60,${.5+.5*Math.sin(T*14)})`;g.lineWidth=8;g.shadowColor='#ff6a30';g.shadowBlur=24;rr(COLX[3][0]-6,414,COLX[4][1]-COLX[3][0]+12,362,10);g.stroke();g.restore()}
 /* winners list (real /wins/recent) */
 for(let i=0;i<5;i++){const y=[457,525,592,658,722][i];patch(98,y-22,246,44,94)}
 if(!rows.length)txt('No big wins yet',103,457,19,'left','#cfd2ff','#12104a');
 rows.slice(0,5).forEach((w,i)=>{const y=[457,525,592,658,722][i];if(i===0&&winFlash>0){g.fillStyle=`rgba(255,220,80,${winFlash*.3})`;rr(96,y-23,250,46,8);g.fill()}txt(w[0].slice(0,12),103,y,19,'left','#fff','#12104a');txt(fmt(w[1])+' Br',338,y,17,'right')});winFlash=Math.max(0,winFlash-dt);
 /* prize boards = server paytable x current bet (no fake jackpots) */
 JP.forEach((j,i)=>{const y=[245,350,447,543][i],ty=[202,309,407,499][i];patch(1350,y-22,288,44,1350);
  g.save();const gr=g.createLinearGradient(0,ty-24,0,ty+24);gr.addColorStop(0,j.c[0]);gr.addColorStop(1,j.c[1]);g.fillStyle=gr;rr(j.px,ty-24,j.pw,48,24);g.fill();g.strokeStyle='rgba(255,255,255,.85)';g.lineWidth=3;g.stroke();g.restore();
  fit(j.lab,j.px+j.pw/2,ty,24,'#fff',j.c[1],j.pw-26);fit(j.val(),1491,y,36,null,null,236)});
 patch(692,30,196,38,688);fit(fmt(S.balShow)+' Br',790,48,34,null,null,186);
 patch(132,848,206,48,112);fit(fmt(S.bet)+' Br',235,871,40,null,null,196);
 /* chips + buttons */
 [[1,525],[5,650],[10,773],[50,896],[100,1018]].forEach(c=>{if(BETS.indexOf(c[0])<0){g.fillStyle='rgba(0,0,0,.55)';g.beginPath();g.arc(c[1],857,60,0,6.3);g.fill()}if(S.bet===c[0]){g.save();g.globalCompositeOperation='lighter';const r=g.createRadialGradient(c[1],857,40,c[1],857,78);r.addColorStop(0,'rgba(255,230,120,.45)');r.addColorStop(1,'rgba(255,230,120,0)');g.fillStyle=r;g.fillRect(c[1]-80,777,160,160);g.restore();g.strokeStyle='#fff';g.lineWidth=5;g.beginPath();g.arc(c[1],857,60+Math.sin(T*5)*2,0,6.3);g.stroke()}});
 const busy=S.busy;
 if(busy||S.auto>0){g.fillStyle='rgba(0,0,0,.35)';[[525,857],[650,857],[773,857],[896,857],[1018,857]].forEach(c=>{g.beginPath();g.arc(c[0],c[1],60,0,6.3);g.fill()})}
 const pul=.5+.5*Math.sin(T*4);g.save();g.globalCompositeOperation='lighter';g.strokeStyle=`rgba(80,255,80,${busy?.08:.15+.25*pul})`;g.lineWidth=10;rr(1446,794,217,122,60);g.stroke();g.restore();
 if(busy){const q=g.createLinearGradient(0,810,0,915);q.addColorStop(0,'#e2542a');q.addColorStop(1,'#a81e10');g.fillStyle=q;rr(1454,802,201,106,53);g.fill();g.strokeStyle='rgba(255,230,160,.8)';g.lineWidth=4;g.stroke();txt('STOP',1555,855,44,'center','#fff','#5a0a00')}
 if(S.auto>0){g.strokeStyle='#ffd23f';g.lineWidth=6;rr(1104,804,157,110,48);g.stroke();txt('STOP '+S.auto,1182,810,24,'center')}
 if(S.pressT>0){S.pressT-=dt;const r=BT[S.press];g.fillStyle=`rgba(255,255,255,${S.pressT*1.6})`;rr(r[0],r[1],r[2],r[3],Math.min(r[2],r[3])/2);g.fill()}
 g.fillStyle=S.turbo?'rgba(255,150,30,.95)':'rgba(20,20,80,.8)';g.beginPath();g.arc(592,48,26,0,6.3);g.fill();g.strokeStyle='#f0b040';g.lineWidth=3;g.stroke();g.font='26px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#fff';g.fillText('⚡',592,50);
 if(!S.sound){g.fillStyle='rgba(0,0,0,.5)';rr(1398,14,122,100,22);g.fill();txt('OFF',1459,90,26,'center','#fff','#222')}
 /* shimmer */
 const bx=((T*420)%(IW*2.2))-300;shg.clearRect(0,0,IW>>1,IH>>1);const q=shg.createLinearGradient(bx/2-60,0,bx/2+60,IH/4);q.addColorStop(0,'rgba(255,255,255,0)');q.addColorStop(.5,'rgba(255,255,255,.95)');q.addColorStop(1,'rgba(255,255,255,0)');shg.fillStyle=q;shg.fillRect(0,0,IW>>1,IH>>1);shg.globalCompositeOperation='destination-in';shg.drawImage(goldM,0,0);shg.globalCompositeOperation='source-over';
 g.save();g.globalCompositeOperation='lighter';g.globalAlpha=.4;g.drawImage(sh,0,0,IW,IH);g.restore();
 /* particles, banners, text */
 P=P.filter(p=>(p.l-=dt)>0);P.forEach(p=>{p.x+=p.vx*dt;p.y+=p.vy*dt;if(p.g)p.vy+=p.g*dt;if(p.k==='c'){const w=p.w*Math.abs(Math.cos(p.l*7+p.ph))+2;g.fillStyle='#ffc61a';g.strokeStyle='#b87400';g.lineWidth=2;g.beginPath();g.ellipse(p.x,p.y,w,p.w,0,0,6.3);g.fill();g.stroke()}else if(p.sp){const k=p.l/p.ml,s=p.s*k;g.fillStyle=`rgba(255,235,160,${k})`;g.fillRect(p.x-s/5,p.y-s,s*.4,s*2);g.fillRect(p.x-s,p.y-s/5,s*2,s*.4)}});
 BN.forEach(b=>{b.l-=dt;b.t+=dt;const k=Math.min(1,b.t/.45),e=1+Math.sin(k*Math.PI)*.22-(1-k)*.8,al=Math.min(1,b.l*2);g.save();g.globalAlpha=al;g.translate(845,520);g.save();g.rotate(b.t*.6);g.globalCompositeOperation='lighter';for(let i=0;i<12;i++){g.rotate(Math.PI/6);g.fillStyle='rgba(120,180,255,.18)';g.beginPath();g.moveTo(0,0);g.lineTo(-70,-600);g.lineTo(70,-600);g.fill()}g.restore();g.scale(e,e);txt(b.txt,0,-40,b.txt.length>9?100:130,'center');if(!b.noamt)txt(fmt(b.amt*Math.min(1,b.t/1.1)),0,60,80,'center');txt(b.sub,0,b.noamt?40:130,36,'center','#fff6c8','#3a2a00');g.restore()});BN=BN.filter(b=>b.l>0);
 FT.forEach(f=>{f.l-=dt;f.y-=40*dt;g.globalAlpha=Math.min(1,f.l*2);txt(f.txt,f.x,f.y,40,'center');g.globalAlpha=1});FT=FT.filter(f=>f.l>0);
 if(flash>0){g.fillStyle=`rgba(255,235,170,${Math.min(1,flash)*.35})`;g.fillRect(0,0,IW,IH);flash-=dt*1.8}
  g.restore()}
function frame(now){const dt=Math.min(.05,(now-last)/1000);last=now;T+=dt;
 S.balShow+=(S.bal-S.balShow)*Math.min(1,dt*5);if(Math.abs(S.bal-S.balShow)<.5)S.balShow=S.bal;tickT-=dt;if(S.balShow<S.bal-1&&tickT<=0){tickT=.07;sfx('tick')}
 if(S.hold&&idleUI()){S.holdT-=dt;if(S.holdT<=0){S.holdT=.09;betStep(S.hold==='plus'?1:-1)}}
 if(S.state==='win'){lineT+=dt}
 if(S.busy||reels.some(r=>r.st!=='idle'))updReels(dt);
 render(dt);requestAnimationFrame(frame)}
let last=0;
function start(){document.getElementById('ld').remove();layout();
 const bc=document.createElement('canvas');bc.width=IW;bc.height=IH;const b=bc.getContext('2d');b.drawImage(IMG.bg,0,0);
 const hw=IW>>1,hh=IH>>1,d=b.getImageData(0,0,IW,IH).data,m=document.createElement('canvas');m.width=hw;m.height=hh;const mc=m.getContext('2d'),id=mc.createImageData(hw,hh);
 for(let y=0;y<hh;y++)for(let x=0;x<hw;x++){const i=((y*2)*IW+x*2)*4;if(d[i]>205&&d[i+1]>145&&d[i+2]<120&&d[i]-d[i+2]>110){const o=(y*hw+x)*4;id.data[o]=id.data[o+1]=id.data[o+2]=id.data[o+3]=255}}
 mc.putImageData(id,0,0);mc.globalCompositeOperation='destination-out';mc.fillRect(395/2,418/2,925/2,352/2);mc.fillRect(0,790/2,IW,IH);mc.fillRect(712/2,10/2,503/2,380/2);mc.fillRect(0,360/2,350/2,400/2);mc.fillRect(1315/2,170/2,357/2,420/2);goldM=m;sh=document.createElement('canvas');sh.width=hw;sh.height=hh;shg=sh.getContext('2d');
 g.imageSmoothingQuality='high';for(let x=430;x<=1290;x+=32){BUL.push([x,398]);BUL.push([x,781])}for(let y=432;y<=760;y+=32){BUL.push([378,y]);BUL.push([1332,y])}for(let i=0;i<60;i++)AMB.push({x:Math.random()*IW,y:Math.random()*IH,v:12+Math.random()*28,r:1.2+Math.random()*2.4,p:Math.random()*6});
 addEventListener('keydown',e=>{if(e.code==='Space'&&!modalOpen()){e.preventDefault();spin()}});cv.addEventListener('pointerdown',press);addEventListener('pointerup',()=>S.hold=null);
 H.balance().then(x=>{S.bal=S.balShow=Number(x.balance)||0}).catch(()=>{});loadWL();setInterval(()=>{if(!document.hidden&&!S.busy)loadWL()},45000);
 requestAnimationFrame(t=>{last=t;frame(t)})}
})();
