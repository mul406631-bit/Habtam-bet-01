'use strict';
const $=s=>document.querySelector(s),sleep=ms=>new Promise(r=>setTimeout(r,ms)),rnd=Math.random,md=(a,n)=>((a%n)+n)%n;
const fmt=n=>n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+' Br';
const tg=(()=>{try{return window.parent.Telegram.WebApp}catch(e){return null}})();
const hap=t=>{try{tg&&tg.HapticFeedback?tg.HapticFeedback.impactOccurred(t):navigator.vibrate&&navigator.vibrate(12)}catch(e){}};

/* ===== REAL BETTING. This file decides NOTHING: every spin (base spin + each free spin), the reel stops, the winning lines, the payout and the balance
   come from the server round through window.parent.__ssHost (kdm_sunshine.js -> /games/slot_15/round/start + /action).
   No local balance, no local paytable, no random result, no fake jackpot, no fake winners. Randomness below is blur filler on the spinning reels only. ===== */
const H=(()=>{try{return window.parent&&window.parent!==window&&window.parent.__ssHost}catch(e){return null}})();
if(!H){document.body.innerHTML='<div style="color:#fff;font:700 24px Arial;padding:40px">Open Sunshine Fruits from the Tolo Birr lobby.</div>';throw new Error('Sunshine Fruits: no host')}
const BOOT=H.boot,T=BOOT.table||null,BETS=BOOT.bets.slice();
/* server symbols a b c d e (low..top) = cherry orange grapes melon seven, W = wild hen, S = scatter bell; lemon is blur filler only */
const SYMS=['cherry','orange','lemon','grapes','melon','bell','seven','wild'];
const FW=[18,16,16,14,12,10,8,4],pick=()=>{let t=rnd()*98,i=0;while((t-=FW[i])>0)i++;return i};
const toIdx=g=>g.map(col=>col.map(n=>{const i=SYMS.indexOf(n);if(i<0)throw new Error('bad symbol');return i}));
const sumOf=ws=>(ws||[]).reduce((a,w)=>a+(Number(w.amount)||0),0);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pay=(s,n)=>T&&T.pay&&T.pay[s]?Number(T.pay[s][n])/10:0;   /* table is x LINE bet; 10 lines -> x total bet */
const xf=m=>m>=100?String(Math.round(m)):m>=10?m.toFixed(1).replace(/\.0$/,''):String(+m.toFixed(2));

let bal=0,shown=0,bet=BOOT.defaultBet,busy=false,auto=0,soundOn=true,R=null,hl={},henJ=0,spinT0=0,stopCb=null,lastGrid=null,fsLeft=0;
const COLS=[[405,570],[585,752],[768,940],[955,1118],[1132,1300]],RY=423,RH=357,CH=RH/3,L=24;

/* ---- sound + ui ---- */
let ac;function snd(f,d=.1,t='sine',v=.07,f2){if(!soundOn)return;try{ac=ac||new(window.AudioContext||webkitAudioContext)();const o=ac.createOscillator(),g=ac.createGain(),n=ac.currentTime;o.type=t;o.frequency.setValueAtTime(f,n);if(f2)o.frequency.exponentialRampToValueAtTime(f2,n+d);g.gain.setValueAtTime(v,n);g.gain.exponentialRampToValueAtTime(.001,n+d);o.connect(g);g.connect(ac.destination);o.start();o.stop(n+d)}catch(e){}}
const jingle=()=>[523,659,784,1047,1319].forEach((f,i)=>setTimeout(()=>snd(f,.28,'triangle',.1),i*100));
let tt0;function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('show');clearTimeout(tt0);tt0=setTimeout(()=>e.classList.remove('show'),1800)}
const M=$('#modal');function modal(h){M.innerHTML=`<div class="box">${h}<button class="x">Close</button></div>`;M.classList.add('show')}
M.onclick=e=>{if(e.target==M||e.target.classList.contains('x')){M.classList.remove('show');return}const a=e.target.closest&&e.target.closest('[data-act]');if(a&&ACT[a.dataset.act])ACT[a.dataset.act]()};
const ACT={};
function twn(el,a,b,ms=700){const t0=performance.now();(function s(t){const k=Math.min(1,(t-t0)/ms);const x=fmt(a+(b-a)*k);el.textContent=x;el.style.fontSize=x.length>14?'30px':x.length>12?'35px':x.length>10?'40px':'';k<1&&requestAnimationFrame(s)})(t0)}
const setBal=()=>{twn($('#bal'),shown,bal);shown=bal};
const drawBet=()=>{$('#bv').textContent=fmt(bet);document.querySelectorAll('.chip').forEach(c=>c.classList.toggle('on',+c.dataset.v==bet));drawBoards()};
const setBet=v=>{if(busy||auto)return;if(BETS.indexOf(v)<0)return;bet=v;drawBet();snd(400+bet*3,.06,'square',.04);hap('light')};
function fitStage(){const vw=innerWidth,vh=innerHeight,por=vh>vw*1.15,k=por?Math.min(vh/1672,vw/941):Math.min(vw/1672,vh/941);
 $('#stage').style.transform=`rotate(${por?90:0}deg) scale(${k})`;Q=Math.min(2,k*(devicePixelRatio||1));cv.width=1672*Q;cv.height=941*Q;ctx.setTransform(Q,0,0,Q,0,0)}

/* ---- recent winners (real /wins/recent) + prize boards (server paytable x current bet) ---- */
let WL=[];
const drawWL=()=>{$('#wl').innerHTML=WL.length?WL.slice(0,5).map(w=>`<li><span class="av">${esc(w.e)}</span><b>${esc(w.n)}</b><em>${fmt(w.a)}</em></li>`).join(''):'<li style="opacity:.7;font-size:24px">No big wins yet</li>'};
async function loadWL(){try{const w=await H.recent();WL=(w||[]).slice(0,5).map(x=>({n:String(x.name||'Player').slice(0,14),e:'🧑🏽',a:Number(x.amount)||0}))}catch(e){}drawWL()}
function drawBoards(){const set=(id,s,v)=>{const j=document.querySelector(id),b=j.querySelector('b');j.querySelector('small').textContent=s;b.textContent=v;b.style.fontSize=v.length>13?'26px':v.length>11?'31px':''};
 if(!T||!T.pay){['#j1','#j2','#j3','#j4'].forEach(id=>set(id,'—','—'));return}
 set('#j1','5 SEVENS',fmt(bet*pay('e',5)));set('#j2','5 MELONS',fmt(bet*pay('d',5)));set('#j3','5 GRAPES',fmt(bet*pay('c',5)));set('#j4','FREE SPINS',(T.free_spins||8)+' × '+(T.fs_mult||2))}

/* ---- canvas / reels ---- */
const cv=$('#c'),ctx=cv.getContext('2d');let Q=1;
const ASSETS={plate:'assets/plate.jpg',girl:'assets/girl.png',gold:'assets/title_gold.png',cherry:'assets/cherry.png',orange:'assets/orange.png',lemon:'assets/lemon.png',grapes:'assets/grapes.png',melon:'assets/melon.png',bell:'assets/bell.png',seven:'assets/seven.png',wild:'assets/wild.png'};
$('#bgblur').style.backgroundImage=`url(${ASSETS.plate})`;
const IM={},reels=COLS.map(()=>{const S=[...Array(L)].map(()=>pick());return{S,pos:0,v:0,st:'idle'}});
const TC=document.createElement('canvas');TC.width=520;TC.height=275;const tc=TC.getContext('2d');
const P=[],STR=[...Array(44)].map(()=>{const a=rnd();return{x:a<.5?520+rnd()*660:rnd()*1672,y:a<.5?100+rnd()*300:790+rnd()*150,p:rnd()*6,s:5+rnd()*9}});
function drawSym(s,cx,cy,sc,al){const im=IM[SYMS[s]];if(!im)return;const u=(cy-(RY+RH/2))/(RH/2),cu=Math.max(.35,1-.22*u*u),big=s==7,k=Math.min(150/im.width,(big?132:108)/im.height)*sc*cu,w=im.width*k,h=im.height*k*Math.max(.55,1-.18*Math.abs(u));ctx.globalAlpha=al*(1-.25*Math.min(1,u*u));ctx.shadowColor='rgba(90,40,0,.4)';ctx.shadowBlur=10*Q;ctx.shadowOffsetY=6*Q;ctx.drawImage(im,cx-w/2,cy-h/2,w,h);ctx.shadowColor='transparent';ctx.globalAlpha=1}
function drawReels(t){reels.forEach((rl,i)=>{const[x0,x1]=COLS[i],cx=(x0+x1)/2,fl=Math.floor(rl.pos),fr=rl.pos-fl;ctx.save();ctx.beginPath();ctx.rect(x0,RY,x1-x0,RH);ctx.clip();
 for(let r=-1;r<=3;r++){const s=rl.S[md(fl-r,L)],cy=RY+(r+fr)*CH+CH/2,win=hl[i+','+r];
  if(win){const p=.5+.5*Math.sin(t*9);ctx.fillStyle=`rgba(255,210,60,${.18+.22*p})`;ctx.beginPath();ctx.roundRect(x0+4,cy-CH/2+3,x1-x0-8,CH-6,16);ctx.fill();ctx.strokeStyle=`rgba(255,240,140,${.6+.4*p})`;ctx.lineWidth=5;ctx.stroke()}
  if(rl.v>10){const o=rl.v*1.4;drawSym(s,cx,cy-o,1,.35);drawSym(s,cx,cy+o,1,.35);drawSym(s,cx,cy,1,.8)}else drawSym(s,cx,cy,win?1.08+.06*Math.sin(t*9):1,1)}
 const gs=ctx.createLinearGradient(0,RY,0,RY+RH);gs.addColorStop(0,'rgba(90,40,0,.4)');gs.addColorStop(.22,'rgba(90,40,0,0)');gs.addColorStop(.78,'rgba(90,40,0,0)');gs.addColorStop(1,'rgba(90,40,0,.4)');ctx.fillStyle=gs;ctx.fillRect(x0,RY,x1-x0,RH);const gh=ctx.createLinearGradient(x0,0,x1,0);gh.addColorStop(0,'rgba(90,40,0,.28)');gh.addColorStop(.15,'rgba(90,40,0,0)');gh.addColorStop(.85,'rgba(90,40,0,0)');gh.addColorStop(1,'rgba(90,40,0,.28)');ctx.fillStyle=gh;ctx.fillRect(x0,RY,x1-x0,RH);
 ctx.restore()})}
const ease=k=>{const c1=1.5,c3=c1+1;return 1+c3*Math.pow(k-1,3)+c1*Math.pow(k-1,2)};
function updReels(now,dt){reels.forEach((rl,i)=>{
 if(rl.st=='wait'&&now>=rl.t0){rl.st='spin';rl.v=0}
 if(rl.st=='spin'){rl.v=Math.min(26,rl.v+dt*90);rl.pos+=rl.v*dt;if(now>=rl.stopAt){const T=Math.ceil(rl.pos)+14;for(let r=0;r<3;r++)rl.S[md(T-r,L)]=R.grid[i][r];rl.p0=rl.pos;rl.T=T;rl.ts=now;rl.st='stop'}}
 else if(rl.st=='stop'){const k=Math.min(1,(now-rl.ts)/1000);rl.pos=rl.p0+(rl.T-rl.p0)*ease(k);rl.v=(1-k)*18;if(k>=1){rl.pos=rl.T;rl.v=0;rl.st='idle';snd(140,.12,'sine',.12,60);hap('light');if(reels.every(x=>x.st=='idle')){const f=stopCb;stopCb=null;if(f)f()}}}})}

/* ---- round (the server decides everything) ---- */
function startReels(){const now=performance.now();spinT0=now;R=null;reels.forEach((rl,i)=>{rl.st='wait';rl.t0=now+i*110;rl.stopAt=Infinity});snd(300,.35,'sawtooth',.05,900);hap('medium');henJ=.5}
function runReels(grid){if(!reels.some(r=>r.st!='idle'))startReels();R={grid};lastGrid=grid;
 const base=Math.max(performance.now(),spinT0+1100);reels.forEach((rl,i)=>{rl.stopAt=base+i*380});
 return new Promise(res=>{stopCb=res})}
function quickStop(){if(R&&reels.some(r=>r.st=='spin')){const n=performance.now();reels.forEach((rl,i)=>{if(rl.st=='spin')rl.stopAt=Math.min(rl.stopAt,n+i*70)})}}
function clearWin(){hl={};$('#winpop').classList.remove('show')}
function showBanner(t,sub){const e=$('#fsb');e.innerHTML=`<b>${esc(t)}</b><small>${esc(sub||'')}</small>`;e.classList.remove('show');void e.offsetWidth;e.classList.add('show')}
async function celebrate(wins,amount,label){
 (wins||[]).forEach(w=>(w.cells||[]).forEach(([c,r])=>hl[c+','+r]=1));
 $('#wv').textContent=fmt(amount);$('#wlab').textContent=label||'WIN';const p=$('#winpop');p.classList.remove('show');void p.offsetWidth;p.classList.add('show');
 burst(840,610,'sp',40);burst(840,610,'coin',30);rain(amount>=bet*10?50:20);jingle();hap('heavy');henJ=1.6;
 await sleep(amount>=bet*10?2800:2300);hl={}}
async function spin(){
 if(busy){quickStop();return false}
 if(bal<bet-1e-9){toast('Not enough balance');stopAuto();return false}
 busy=true;setUI();clearWin();
 const before=bal;bal=before-bet;setBal();startReels();
 let ok=true,payout=0;
 try{
  const res=await H.spin(bet);                                   /* the server round: RNG, payout, balance */
  if(!res||!res.grid||res.grid.length!==5)throw new Error('bad server grid');
  const cap=Number(res.win)||0;let run=0;
  await runReels(toIdx(res.grid));await sleep(250);
  const baseSum=Math.min(cap,sumOf(res.wins));
  if(baseSum>0){run=baseSum;bal=before-bet+run;setBal();await celebrate(res.wins,baseSum)}
  else if(res.scatters===2){toast('So close! One more bell!')}
  if(res.freeSpins&&res.freeSpins.length){
   const n=res.freeSpins.length;clearWin();showBanner('FREE SPINS','×'+((T&&T.fs_mult)||2)+' on every line win');snd(880,.3,'sine',.1,1320);rain(40);await sleep(1900);
   for(let i=0;i<n;i++){const f=res.freeSpins[i];clearWin();fsLeft=n-i;showBanner('FREE SPIN '+(i+1)+' / '+n,'no extra bet');await runReels(toIdx(f.grid));
    const fw=Math.max(0,Math.min(Number(f.win)||0,cap-run));
    if(fw>0){run+=fw;bal=before-bet+run;setBal();await celebrate(f.wins,fw)}else await sleep(450)}
   fsLeft=0;$('#fsb').classList.remove('show');
   if(cap>0){await celebrate([],cap,'FREE SPINS TOTAL')}
  }
  clearWin();payout=cap;
  const nb=Number(res.balance);bal=isFinite(nb)?nb:before-bet+payout;setBal();
  if(payout>0)loadWL();
 }catch(e){ok=false;stopAuto();fsLeft=0;$('#fsb').classList.remove('show');clearWin();
  /* a failed round: let the reels settle on the last known grid, then take the true balance from the server */
  try{if(reels.some(r=>r.st!='idle')){const g=lastGrid||[...Array(5)].map(()=>[pick(),pick(),pick()]);await runReels(g)}}catch(_){}
  const m=String((e&&e.message)||e);toast(/insufficient/i.test(m)?'Not enough balance':m.slice(0,80));
  try{const b=await H.balance();bal=Number(b.balance)||0}catch(_){bal=before}setBal()}
 busy=false;setUI();
 if(ok&&auto>0){auto--;paintAuto();if(auto>0&&!document.hidden){await sleep(payout>0?1500:600);if(auto>0&&!busy)spin()}else stopAuto()}
 return ok}
function paintAuto(){$('#auto').classList.toggle('on',auto>0);$('#autoT').textContent=auto>0?'Stop '+auto:'Auto Play'}
function stopAuto(){auto=0;paintAuto()}
function setUI(){['#minus','#plus','#max'].forEach(id=>$(id).classList.toggle('dis',busy||auto>0));document.querySelectorAll('.chip').forEach(c=>c.classList.toggle('dis',busy||auto>0));$('#spin').classList.toggle('busy',busy)}

/* ---- fx ---- */
function burst(x,y,t,n){for(let i=0;i<n;i++){const a=rnd()*6.283,s=2+rnd()*(t=='sp'?7:10);P.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-(t=='sp'?0:7),t,l:1,r:t=='coin'?9+rnd()*7:2+rnd()*4,ph:rnd()*6,c:`hsl(${[48,35,55,320][i%4]},100%,62%)`})}}
const rain=n=>{for(let i=0;i<n;i++)P.push({x:rnd()*1672,y:-20-rnd()*400,vx:(rnd()-.5)*2,vy:3+rnd()*4,t:'coin',l:1,r:9+rnd()*7,ph:rnd()*6})};
function drawFX(dt){for(let i=P.length-1;i>=0;i--){const p=P[i];p.x+=p.vx*dt*60;p.y+=p.vy*dt*60;p.vy+=(p.t=='sp'?.05:.3)*dt*60;p.ph+=.2*dt*60;p.l-=(p.t=='sp'?.025:.004)*dt*60;
  if(p.l<=0||p.y>960){P.splice(i,1);continue}ctx.globalAlpha=Math.min(1,p.l*2);
  if(p.t=='coin'){ctx.fillStyle='#ffc61f';ctx.strokeStyle='#b36a00';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(p.x,p.y,p.r*Math.abs(Math.cos(p.ph))+.5,p.r,0,0,7);ctx.fill();ctx.stroke()}
  else{ctx.globalCompositeOperation='lighter';ctx.fillStyle=p.c;ctx.beginPath();ctx.arc(p.x,p.y,p.r*p.l,0,7);ctx.fill();ctx.globalCompositeOperation='source-over'}}ctx.globalAlpha=1}
let last=performance.now(),T0=last;
function drawPlate(t){ctx.drawImage(IM.plate,0,0,1672,941);
 ctx.save();ctx.beginPath();ctx.rect(0,0,230,110);ctx.clip();for(let y=0;y<110;y+=5)ctx.drawImage(IM.plate,0,y,230,5,Math.sin(t*1.1+y*.04)*2.2*(1-y/110),y,230,5);ctx.restore();
 ctx.save();ctx.beginPath();ctx.rect(385,345,210,52);ctx.clip();for(let y=345;y<397;y+=3)ctx.drawImage(IM.plate,385,y,210,3,385+Math.sin(t*3+y*.2)*1.8,y,210,3);ctx.restore()}
function loop(now){const dt=Math.min(.05,(now-last)/1000);last=now;const t=(now-T0)/1000;ctx.clearRect(0,0,1672,941);
 drawPlate(t);if(henJ>0)henJ=Math.max(0,henJ-dt);const spinning=reels.some(r=>r.st!='idle');
 // sun: slowly turning rays of light
 ctx.save();ctx.globalCompositeOperation='lighter';ctx.translate(150,95);ctx.rotate(t*.12);for(let i=0;i<14;i++){ctx.rotate(Math.PI/7);const g=ctx.createLinearGradient(0,0,200,0);g.addColorStop(0,'rgba(255,230,120,.22)');g.addColorStop(1,'rgba(255,230,120,0)');ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(0,-8);ctx.lineTo(200,-30);ctx.lineTo(200,30);ctx.lineTo(0,8);ctx.fill()}ctx.restore();
 // girl: alpha cut-out, breathes, hair sways, cheers on a win
 const pop=henJ>0?Math.abs(Math.sin((1.6-henJ)*6))*.02*Math.min(1,henJ*1.5):0;
 ctx.save();ctx.translate(1010,405);ctx.rotate(Math.sin(t*.9)*.004+(henJ>0?Math.sin(t*10)*.006:0));const gsc=1+Math.sin(t*1.6)*.004+pop;ctx.scale(gsc,gsc);
 for(let sy=0;sy<353;sy+=4){const off=Math.sin(t*1.8+sy*.03)*2.2*Math.min(1,Math.max(0,(sy-60)/160));ctx.drawImage(IM.girl,0,sy,505,4,770-1010+off,52-405+sy,505,4.5)}ctx.restore();
 // title shine only on the golden letters
 tc.globalCompositeOperation='source-over';tc.clearRect(0,0,520,275);const bx=((t*260)%1300)-300,gr=tc.createLinearGradient(bx,0,bx+120,80);gr.addColorStop(0,'#fff0');gr.addColorStop(.5,'#ffffffcc');gr.addColorStop(1,'#fff0');tc.fillStyle=gr;tc.fillRect(0,0,520,275);tc.globalCompositeOperation='destination-in';tc.drawImage(IM.gold,0,0);ctx.globalCompositeOperation='lighter';ctx.drawImage(TC,215,70);ctx.globalCompositeOperation='source-over';
 updReels(now,dt);drawReels(t);
 // marquee bulbs chase around the reel frame
 ctx.globalCompositeOperation='lighter';let bi=0;const bulb=(x,y)=>{const a=.12+.55*Math.max(0,Math.sin(t*(spinning?10:5)-bi*.55))+(hl&&Object.keys(hl).length?.25*Math.sin(t*12+bi):0);bi++;const g=ctx.createRadialGradient(x,y,0,x,y,16);g.addColorStop(0,`rgba(255,240,170,${Math.max(0,a)})`);g.addColorStop(1,'#fff0');ctx.fillStyle=g;ctx.fillRect(x-16,y-16,32,32)};
 for(let x=430;x<=1310;x+=36)bulb(x,411);for(let y=440;y<=770;y+=36)bulb(1346,y);for(let x=1310;x>=430;x-=36)bulb(x,791);for(let y=770;y>=440;y-=36)bulb(388,y);
 ctx.strokeStyle='#fff';STR.forEach(s=>{const a=Math.max(0,Math.sin(t*2.2+s.p));if(a<.05)return;ctx.globalAlpha=a*.9;ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(s.x-s.s,s.y);ctx.lineTo(s.x+s.s,s.y);ctx.moveTo(s.x,s.y-s.s);ctx.lineTo(s.x,s.y+s.s);ctx.stroke()});ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 drawFX(dt);requestAnimationFrame(loop)}

/* ---- wiring ---- */
$('#spin').onclick=()=>spin();
document.querySelectorAll('.chip').forEach((c,i)=>{const v=(BOOT.chips||[])[i];if(v==null){c.style.display='none';return}c.dataset.v=v;c.textContent=v>=1000?(v/1000)+'K':v;c.onclick=()=>setBet(+c.dataset.v)});
$('#max').onclick=()=>{if(busy||auto)return;let b=BETS[0];for(const x of BETS)if(x<=bal+1e-9)b=x;setBet(b)};
const step=d=>{if(busy||auto)return;const i=BETS.indexOf(bet),j=Math.max(0,Math.min(BETS.length-1,(i<0?0:i)+d));setBet(BETS[j])};
$('#minus').onclick=()=>step(-1);$('#plus').onclick=()=>step(1);
$('#auto').onclick=()=>{if(auto>0){stopAuto();toast('Auto Play stopped');setUI();return}if(busy)return;auto=25;paintAuto();snd(600,.06,'square',.04);setUI();spin()};   /* at most 25 auto spins */
$('#snd').onclick=()=>{soundOn=!soundOn;$('#sic').textContent=soundOn?'🔊':'🔇';toast(soundOn?'Sound ON':'Sound OFF')};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopAuto()});
const guard=()=>{if(busy){toast('Wait for the spin to finish');return true}return false};
const closeM=()=>M.classList.remove('show');
function rowHtml(k,s){return `<div class="prow"><img src="assets/${k}.png" alt=""><span>×${xf(pay(s,3))} · ×${xf(pay(s,4))} · ×${xf(pay(s,5))}</span></div>`}
function paytable(){if(!T||!T.pay){modal('<h2>Paytable</h2><p>Not available right now.</p>');return}
 modal(`<h2>Paytable</h2><p>5 reels · 10 lines. 3, 4 or 5 matching symbols from the left win. Wins are × your total bet (3 · 4 · 5 symbols).</p>`+
  rowHtml('seven','e')+rowHtml('melon','d')+rowHtml('grapes','c')+rowHtml('orange','b')+rowHtml('cherry','a')+
  `<div class="prow"><img src="assets/wild.png" alt=""><span>WILD · reels 2-4 · substitutes for every symbol except the bell</span></div>`+
  `<div class="prow"><img src="assets/bell.png" alt=""><span>BELL · anywhere · ×${xf(Number(T.scatter['3']))} · ×${xf(Number(T.scatter['4']))} · ×${xf(Number(T.scatter['5']))}</span></div>`+
  `<p>3 or more bells = ${T.free_spins} FREE SPINS, every line win ×${T.fs_mult}.</p>`)}
function help(){modal(`<h2>How to play</h2><p>1. Pick your bet. 2. Press Spin. Every spin is a real round decided by the server; your balance is your real wallet.</p><p>3 or more bells anywhere start ${T?T.free_spins:8} free spins with all line wins ×${T?T.fs_mult:2}.</p><p>Auto Play runs up to 25 spins and stops when your balance runs out.</p>`)}
function fsc(){try{tg.requestFullscreen()}catch(e){try{window.parent.document.documentElement.requestFullscreen()}catch(e2){}}closeM()}
function goWallet(){if(guard())return;stopAuto();H.openWallet()}
function goBack(){if(guard())return;stopAuto();H.exit()}
Object.assign(ACT,{paytable,help,fsc,goWallet,goBack});
function menu(){modal(`<h2>☰ Menu</h2><div class="mrow" data-act="paytable">Paytable <span>›</span></div><div class="mrow" data-act="help">How to play <span>›</span></div><div class="mrow" data-act="fsc">Fullscreen <span>⛶</span></div><div class="mrow" data-act="goWallet">Wallet <span>›</span></div><div class="mrow" data-act="goBack">Back to lobby <span>‹</span></div>`)}
$('#menu').onclick=menu;
$('#rank').onclick=()=>{if(guard())return;stopAuto();H.exit('leaderboard')};
$('#bon').onclick=()=>modal(`<h2>🎁 Bonuses</h2><p>3 or more bells anywhere = ${T?T.free_spins:8} FREE SPINS with every line win ×${T?T.fs_mult:2}. No extra bet is taken during free spins.</p>`);
$('#topup').onclick=()=>goWallet();
['#j1','#j2','#j3','#j4'].forEach(id=>$(id).onclick=()=>paytable());
addEventListener('resize',fitStage);drawWL();$('#bal').textContent=fmt(bal);drawBet();H.balance().then(b=>{bal=shown=Number(b.balance)||0;$('#bal').textContent=fmt(bal)}).catch(()=>{});loadWL();setInterval(()=>{if(!document.hidden&&!busy)loadWL()},45000);
Promise.all(Object.entries(ASSETS).map(([k,u])=>new Promise(r=>{const i=new Image();i.onload=()=>{IM[k]=i;r()};i.onerror=r;i.src=u}))).then(()=>{
 reels.forEach(rl=>{for(let r=0;r<3;r++)rl.S[md(-r,L)]=pick()});fitStage();requestAnimationFrame(loop)});
