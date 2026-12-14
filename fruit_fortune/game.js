'use strict';
/* Fruit Fortune - animated stage, REAL betting. This file decides NOTHING: every spin (base spin + each free spin), the stops, the wins,
   the payout and the balance come from the server round via window.parent.__ffHost (kdm_fruit_fortune.js -> /games/slot_12/round/*).
   No local balance, no local paytable, no random result, no fake jackpot / fake winners. */
const $=s=>document.querySelector(s),sleep=ms=>new Promise(r=>setTimeout(r,ms)),rnd=Math.random,md=(a,n)=>((a%n)+n)%n;
const fmt=n=>Number(n||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+' Br';
const H=window.parent&&window.parent.__ffHost;
if(!H){document.body.innerHTML='<p style="color:#fff;padding:20px">Open Fruit Fortune from the app lobby.</p>';throw new Error('no host')}
const BOOT=H.boot,T=BOOT.table||null;
const hap=t=>{try{if(typeof window.parent.haptic==='function')window.parent.haptic(t);else window.parent.Telegram.WebApp.HapticFeedback.impactOccurred(t)}catch(e){}};

/* art keys the host maps the server symbols to: a cherry, b orange, c grapes, d melon, e seven, W wild (bell), S scatter (bar) */
const FILL=['cherry','cherry','orange','orange','grapes','grapes','melon','seven','wild','scatter'];
const fillSym=()=>FILL[rnd()*FILL.length|0];
const BETS=BOOT.bets.slice();
let bal=0,shown=0,bet=BOOT.defaultBet,busy=false,auto=0,soundOn=true,R=null,hl={},henJ=0,minStop=0,allStopped=null;
const COLS=[[395,565],[580,745],[760,925],[940,1105],[1120,1285]],RY=415,RH=357,CH=RH/3,L=24;

/* ---- sound + ui ---- */
let ac;function snd(f,d=.1,t='sine',v=.07,f2){if(!soundOn)return;try{ac=ac||new(window.AudioContext||webkitAudioContext)();const o=ac.createOscillator(),g=ac.createGain(),n=ac.currentTime;o.type=t;o.frequency.setValueAtTime(f,n);if(f2)o.frequency.exponentialRampToValueAtTime(f2,n+d);g.gain.setValueAtTime(v,n);g.gain.exponentialRampToValueAtTime(.001,n+d);o.connect(g);g.connect(ac.destination);o.start();o.stop(n+d)}catch(e){}}
const jingle=()=>[523,659,784,1047,1319].forEach((f,i)=>setTimeout(()=>snd(f,.28,'triangle',.1),i*100));
let tt0;function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('show');clearTimeout(tt0);tt0=setTimeout(()=>e.classList.remove('show'),2200)}
const M=$('#modal');function modal(h){M.innerHTML=`<div class="box">${h}<button class="x">OK</button></div>`;M.classList.add('show')}
M.onclick=e=>{if(e.target==M||e.target.classList.contains('x'))M.classList.remove('show')};
function twn(el,a,b,ms=700){const t0=performance.now();(function s(t){const k=Math.min(1,(t-t0)/ms),x=fmt(a+(b-a)*k);el.textContent=x;el.style.fontSize=x.length>13?'27px':x.length>11?'32px':'';k<1&&requestAnimationFrame(s)})(t0)}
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
 modal('<h2>☰ Paytable</h2><p>5 reels · 10 lines. 3, 4 or 5 matching symbols from the left win; the WILD bell (reels 2-4) substitutes for every fruit. Wins shown as × your total bet (3 · 4 · 5 symbols).</p><table>'+
  row('seven','e')+row('melon','d')+row('grapes','c')+row('orange','b')+row('cherry','a')+
  `<tr><td><img src="assets/bar.png"> SCATTER</td><td class="r">×${xf(Number(T.scatter['3']))} · ×${xf(Number(T.scatter['4']))} · ×${xf(Number(T.scatter['5']))}</td></tr></table>`+
  `<p>3+ scatter BAR symbols anywhere = ${T.free_spins} FREE SPINS, all wins ×${T.fs_mult}.</p>`)}

/* ---- canvas / reels ---- */
const cv=$('#c'),ctx=cv.getContext('2d');let Q=1;
const ASSETS={plate:'assets/plate.jpg',woman:'assets/woman.png',gold:'assets/title_gold.png',cherry:'assets/cherry.png',orange:'assets/orange.png',grapes:'assets/grapes.png',melon:'assets/melon.png',seven:'assets/seven.png',wild:'assets/bell.png',scatter:'assets/bar.png'};
$('#bgblur').style.backgroundImage=`url(${ASSETS.plate})`;
const IM={},reels=COLS.map(()=>{const S=[...Array(L)].map(fillSym);return{S,pos:0,v:0,st:'idle'}});
const TC=document.createElement('canvas');TC.width=620;TC.height=240;const tc=TC.getContext('2d');
const HS=[[90,720],[160,700],[270,690],[1400,650],[1450,700],[1550,700],[1500,740],[480,330],[520,360],[710,230],[700,190],[120,180],[560,90],[1230,250],[1190,300],[1100,150],[900,100],[1580,660],[1620,640],[300,620]];
const P=[],STR=[...Array(40)].map((_,i)=>{const q=HS[i%HS.length];return{x:q[0]+(rnd()-.5)*40,y:q[1]+(rnd()-.5)*40,p:rnd()*6,s:5+rnd()*9}});
function ribbon(txt,fill,cx,y){ctx.save();ctx.font='800 21px Trebuchet MS,Arial';ctx.textAlign='center';const tw=ctx.measureText(txt).width+22;ctx.fillStyle=fill;ctx.strokeStyle='#fff3b0';ctx.lineWidth=2.5;ctx.beginPath();ctx.roundRect(cx-tw/2,y,tw,26,13);ctx.fill();ctx.stroke();ctx.fillStyle='#fff';ctx.fillText(txt,cx,y+19);ctx.restore()}
function drawSym(s,cx,cy,sc,al){const im=IM[s];if(!im)return;const u=(cy-(RY+RH/2))/(RH/2),cu=Math.max(.35,1-.22*u*u),big=s=='wild',k=Math.min(150/im.width,(big?132:108)/im.height)*sc*cu,w=im.width*k,h=im.height*k*Math.max(.55,1-.18*Math.abs(u));ctx.globalAlpha=al*(1-.25*Math.min(1,u*u));ctx.shadowColor='rgba(90,50,10,.4)';ctx.shadowBlur=10*Q;ctx.shadowOffsetY=6*Q;ctx.drawImage(im,cx-w/2,cy-h/2,w,h);ctx.shadowColor='transparent';ctx.globalAlpha=1;
 if((s=='wild'||s=='scatter')&&al>.9&&Math.abs(u)<.6)ribbon(s=='wild'?'WILD':'FREE',s=='wild'?'#d8201c':'#ff8a00',cx,cy+h/2-16)}
function drawReels(t){reels.forEach((rl,i)=>{const[x0,x1]=COLS[i],cx=(x0+x1)/2,fl=Math.floor(rl.pos),fr=rl.pos-fl;ctx.save();ctx.beginPath();ctx.rect(x0,RY,x1-x0,RH);ctx.clip();
 for(let r=-1;r<=3;r++){const s=rl.S[md(fl-r,L)],cy=RY+(r+fr)*CH+CH/2,win=hl[i+','+r];
  if(win){const p=.5+.5*Math.sin(t*9);ctx.fillStyle=`rgba(255,210,60,${.18+.22*p})`;ctx.beginPath();ctx.roundRect(x0+4,cy-CH/2+3,x1-x0-8,CH-6,16);ctx.fill();ctx.strokeStyle=`rgba(255,240,140,${.6+.4*p})`;ctx.lineWidth=5;ctx.stroke()}
  if(rl.v>10){const o=rl.v*1.4;drawSym(s,cx,cy-o,1,.35);drawSym(s,cx,cy+o,1,.35);drawSym(s,cx,cy,1,.8)}else drawSym(s,cx,cy,win?1.08+.06*Math.sin(t*9):1,1)}
 const gs=ctx.createLinearGradient(0,RY,0,RY+RH);gs.addColorStop(0,'rgba(90,50,10,.4)');gs.addColorStop(.22,'rgba(90,50,10,0)');gs.addColorStop(.78,'rgba(90,50,10,0)');gs.addColorStop(1,'rgba(90,50,10,.4)');ctx.fillStyle=gs;ctx.fillRect(x0,RY,x1-x0,RH);const gh=ctx.createLinearGradient(x0,0,x1,0);gh.addColorStop(0,'rgba(90,50,10,.28)');gh.addColorStop(.15,'rgba(90,50,10,0)');gh.addColorStop(.85,'rgba(90,50,10,0)');gh.addColorStop(1,'rgba(90,50,10,.28)');ctx.fillStyle=gh;ctx.fillRect(x0,RY,x1-x0,RH);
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
 ctx.drawImage(IM.plate,0,0,1672,941);if(henJ>0)henJ=Math.max(0,henJ-dt);const spinning=reels.some(r=>r.st!='idle');
 // hostess: soft-edged overlay on her own pixels; only a tiny breath so nothing looks pasted; cheers on a win
 const pop=henJ>0?Math.abs(Math.sin((1.6-henJ)*6))*.02*Math.min(1,henJ*1.5):0;
 ctx.save();ctx.translate(810,388);ctx.rotate(Math.sin(t*.9)*.002+(henJ>0?Math.sin(t*10)*.004:0));const gsc=1+Math.sin(t*1.6)*.003+pop;ctx.scale(gsc,gsc);ctx.drawImage(IM.woman,-200,-328,405,328);ctx.restore();
 // title shine only on the golden letters and crown
 tc.globalCompositeOperation='source-over';tc.clearRect(0,0,620,240);const bx=((t*300)%1300)-300,gr=tc.createLinearGradient(bx,0,bx+130,90);gr.addColorStop(0,'#fff0');gr.addColorStop(.5,'#ffffffcc');gr.addColorStop(1,'#fff0');tc.fillStyle=gr;tc.fillRect(0,0,620,240);tc.globalCompositeOperation='destination-in';tc.drawImage(IM.gold,0,0);ctx.globalCompositeOperation='lighter';ctx.drawImage(TC,10,0);ctx.globalCompositeOperation='source-over';
 updReels(now,dt);drawReels(t);
 // marquee bulbs chase around the reel frame
 ctx.globalCompositeOperation='lighter';let bi=0;const bulb=(x,y)=>{const a=.1+.5*Math.max(0,Math.sin(t*(spinning?10:5)-bi*.55))+(Object.keys(hl).length?.25*Math.sin(t*12+bi):0);bi++;const g=ctx.createRadialGradient(x,y,0,x,y,16);g.addColorStop(0,`rgba(255,245,170,${Math.max(0,a)})`);g.addColorStop(1,'#fff0');ctx.fillStyle=g;ctx.fillRect(x-16,y-16,32,32)};
 for(let x=395;x<=1295;x+=36)bulb(x,396);for(let y=425;y<=750;y+=34)bulb(1318,y);for(let x=1295;x>=395;x-=36)bulb(x,782);for(let y=750;y>=425;y-=34)bulb(366,y);
 ctx.strokeStyle='#fff';STR.forEach(s=>{const a=Math.max(0,Math.sin(t*2.2+s.p));if(a<.05)return;ctx.globalAlpha=a*.9;ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(s.x-s.s,s.y);ctx.lineTo(s.x+s.s,s.y);ctx.moveTo(s.x,s.y-s.s);ctx.lineTo(s.x,s.y+s.s);ctx.stroke()});ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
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
$('#bon').onclick=()=>modal(`<h2>🎁 Bonuses</h2><p>⭐ 3, 4 or 5 scatter BAR symbols anywhere on the reels start ${T?T.free_spins:8} FREE SPINS with all wins ×${T?T.fs_mult:2}.</p><p>🏆 Ranking and your daily rewards are in the app menu.</p>`);
$('#menu').onclick=paytable;[...document.querySelectorAll('.jp')].forEach(j=>j.onclick=paytable);
$('#topup').onclick=()=>{if(busy){toast('Wait for the spin to finish');return}H.openWallet()};
$('#back').onclick=()=>{if(busy){toast('Wait for the spin to finish');return}auto=0;H.exit()};
addEventListener('resize',fitStage);paintTiles();$('#bv').textContent=fmt(bet);paintBtns();drawWL();setInterval(drawWL,15000);
document.querySelectorAll('.chip').forEach(c=>c.classList.toggle('on',+c.dataset.v==bet));
Promise.all(Object.entries(ASSETS).map(([k,u])=>new Promise(r=>{const i=new Image();i.onload=()=>{IM[k]=i;r()};i.onerror=r;i.src=u}))).then(async()=>{
 try{const b=await H.balance();bal=shown=Number(b.balance)||0}catch(e){}$('#bal').textContent=fmt(bal);
 reels.forEach(rl=>{for(let r=0;r<3;r++)rl.S[md(-r,L)]=fillSym()});fitStage();requestAnimationFrame(loop)});
