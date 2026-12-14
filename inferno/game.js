'use strict';
const $=s=>document.querySelector(s),sleep=ms=>new Promise(r=>setTimeout(r,ms)),rnd=Math.random;
const fmt=n=>n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+' Br';
const P0=window.parent,H=P0&&P0.__infHost;   // real-money host (kdm_inferno.js): server rounds, balance, wallet, recent winners
const hap=t=>{try{P0.Telegram.WebApp.HapticFeedback.impactOccurred(t)}catch(e){}};

/* ===== HOST: the stage never decides a round. Every hop is a server answer (/games/inferno/round/start -> action step -> action cashout);
   the ladder multipliers are the SERVER's (RTP / reach probability at the configured house edge). ===== */
const BOOT=(H&&H.boot)||{bets:[10,20,50,100],defaultBet:100,mul:[1.2,1.5,2,3,5,10]};
let MUL=BOOT.mul.slice();
const ADAPTER={bets:BOOT.bets,autoRung:[1,2,3,4,5]};   // auto cash-out = reach platform 2..6
let bi=Math.max(0,ADAPTER.bets.indexOf(BOOT.defaultBet)),bal=0,shown=0,bet=ADAPTER.bets[bi],ai=3,auto=true,st='idle',step=-1,mult=1,shownM=1,soundOn=true,lastWin=0,stepping=false;
const plist=$('#plist'),more=$('#more'),M=$('#modal');

let ac;function snd(f,d=.1,t='sine',v=.07,f2){if(!soundOn)return;try{ac=ac||new(window.AudioContext||webkitAudioContext)();const o=ac.createOscillator(),g=ac.createGain(),n=ac.currentTime;o.type=t;o.frequency.setValueAtTime(f,n);if(f2)o.frequency.exponentialRampToValueAtTime(f2,n+d);g.gain.setValueAtTime(v,n);g.gain.exponentialRampToValueAtTime(.001,n+d);o.connect(g);g.connect(ac.destination);o.start();o.stop(n+d)}catch(e){}}
const jingle=()=>[523,659,784,1047,1319].forEach((f,i)=>setTimeout(()=>snd(f,.28,'triangle',.1),i*100));
let tt0;function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('show');clearTimeout(tt0);tt0=setTimeout(()=>e.classList.remove('show'),1800)}
function modal(h){M.innerHTML=`<div class="box pn">${h}<button class="x">OK</button></div>`;M.classList.add('show')}
M.onclick=e=>{if(e.target.id=='sndt'){soundOn=!soundOn;e.target.textContent='🔊 Sound: '+(soundOn?'ON':'OFF')}else if(e.target==M||e.target.classList.contains('x'))M.classList.remove('show')};
function twn(el,a,b,fn,ms=600){const t0=performance.now();(function s(t){const k=Math.min(1,(t-t0)/ms);el.textContent=fn(a+(b-a)*k);k<1&&requestAnimationFrame(s)})(t0)}
const setBal=()=>{twn($('#bal'),shown,bal,fmt);twn($('#blv'),shown,bal,fmt);shown=bal};
const mf=v=>v.toFixed(2)+'x';
function setMult(v){twn($('#mv'),shownM,v,mf,450);shownM=v;mult=v;const e=$('#mv');e.classList.remove('pu');void e.offsetWidth;e.classList.add('pu')}
const syncAuto=()=>{$('#asw').classList.toggle('off',!auto);$('#asw em').textContent=auto?'ON':'OFF';$('#at').textContent='@ '+mf(MUL[ADAPTER.autoRung[ai]])+' ⌄'};
function goUI(){const b=$('#go');b.classList.toggle('cash',st=='run');b.classList.toggle('busy',st=='fall'||st=='done'||st=='starting'||(st=='run'&&(stepping||step<0)));$('#bet').classList.toggle('lock',st!='idle');
 $('#gt').textContent=st=='run'?'Cash Out':'Start Game';$('#gs').textContent=st=='run'?fmt(bet*(step<0?1:MUL[step])):(st=='starting'?'Starting…':'Good Luck!')}

const crown='<svg class="crown"><use href="#crown"/></svg>';
let PL=[];const AV=['🧔🏾','👨🏿','👨🏽','🧑🏾','👨🏾','👩🏽','👩🏾','🧑🏽','👩🏿','👨🏻','👩🏽','🧔🏽'];   // PL = REAL recent winning rounds of this game (masked names, server multiplier)
const sorted=()=>[...PL].sort((a,b)=>b.m-a.m);
function drawPL(){const s=plist.scrollTop,o=more.dataset.o=='1',L=sorted();more.style.display=L.length>8?'':'none';
 plist.innerHTML=L.length?(o?L:L.slice(0,8)).map((p,i)=>`<li><i>${i+1}</i>${i?`<span class="av">${p.e}</span>`:crown}<b>${p.n}</b><em>${p.m.toFixed(2)}x</em></li>`).join(''):'<li><b>No wins yet - be the first!</b></li>';plist.scrollTop=s}
more.onclick=()=>{const o=more.dataset.o=='1';more.dataset.o=o?'0':'1';more.textContent=o?'Show More ⌄':'Show Less ⌃';drawPL();snd(500,.05,'square',.04)};
async function loadLive(){try{const L=H&&H.live?await H.live():[];PL=L.map(w=>({n:String(w.name),e:AV[(parseInt(String(w.name).replace(/\D/g,''),10)||0)%AV.length],m:Number(w.multiplier)||0}));drawPL()}catch(e){}}
setInterval(()=>{if(!document.hidden)loadLive()},8000);
setInterval(()=>{$('#tm').textContent=st=='idle'?'READY':st=='run'?'LIVE':'--:--'},400);

/* ---- round (server-driven) ---- */
const wait=()=>new Promise(r=>{hopP.res=r});
const errMsg=e=>{const m=String((e&&e.message)||e||'');return /insufficient|balance/i.test(m)?'Not enough balance':(m||'Connection problem')};
async function syncBal(){try{if(H){const b=await H.balance();if(isFinite(b)){bal=b;setBal()}}}catch(e){}}
async function start(){
 if(st=='run')return cash();if(st!='idle')return;
 if(bal<bet){toast('Not enough balance');return}
 st='starting';goUI();let s;
 try{s=await H.start(bet)}catch(e){st='idle';goUI();toast(errMsg(e));syncBal();return}
 if(s.multipliers&&s.multipliers.length>=6)MUL=s.multipliers.slice(0,6);syncAuto();bal=isFinite(s.balance)?s.balance:bal-bet;setBal();
 st='run';step=-1;broke=null;fallP=null;stepping=false;setMult(1);goUI();$('#tm').textContent='LIVE';
 snd(300,.4,'sawtooth',.06,900);hap('medium');
 climb(0)}
async function climb(from){
 for(let k=from;k<6;k++){
  await sleep(750);if(st!='run')return;
  stepping=true;goUI();
  const req=H.step().catch(e=>({err:e}));
  hopP={k,a:geo(step),b:geo(k),t0:performance.now(),ok:true};
  await wait();const r=await req;stepping=false;
  if(st!='run')return;
  if(r.err){goUI();resync(r.err);return}
  if(!r.safe){syncBal();fall(k);return}                       // the server says this platform crumbles
  step=k;setMult(r.multiplier||MUL[k]);snd(500+k*120,.2,'triangle',.09);hap('light');const g=geo(k);burst(g.x,g.y,'sp',16);
  if(r.status=='WON'){settle(r.payout,r.balance,true,k);return}   // top platform: the server paid the full ladder
  goUI();
  if(auto&&k>=ADAPTER.autoRung[ai]){await sleep(350);cash(true);return}
 }}
function settle(payout,balAfter,a,k){st='done';goUI();const w=Number(payout)||0;
 bal=isFinite(balAfter)?balAfter:bal+w;setBal();lastWin=w;$('#lwv').textContent=fmt(w);loadLive();
 const g=geo(k);burst(g.x,g.y,'coin',34);rain(20);jingle();hap('heavy');toast((a?'⚡ Auto Cash Out ':'💰 Cashed out ')+fmt(w));
 goUI();setTimeout(reset,1800);syncBal()}
async function cash(a){
 if(st!='run'||stepping||step<0)return;
 st='done';goUI();let r;
 try{r=await H.cashout()}catch(e){st='run';goUI();toast(errMsg(e));return}
 settle(r.payout,r.balance,a,step)}
async function adopt(a){   // continue a round that is still open on the server (app closed / connection lost mid-round)
 bet=Number(a.stake)||bet;$('#bv').textContent=fmt(bet);if(a.multipliers&&a.multipliers.length>=6){MUL=a.multipliers.slice(0,6);syncAuto()}
 const p=Number(a.progress)||0;step=p-1;stepping=false;broke=null;fallP=null;hopP=null;st='run';setMult(p?MUL[p-1]:1);goUI();toast('Round resumed');climb(p)}
async function resync(e){toast(errMsg(e));let a=null;try{a=await H.active()}catch(_){}
 if(a){adopt(a);return}st='idle';reset();syncBal()}
function fall(k){st='fall';const g=geo(k);broke={i:k,t0:performance.now()};burst(g.x,g.y,'rock',16);fallP={x:g.x,y:g.y-58*S,vx:SW*.0015,vy:-SH*.012,r:0};roar=1;shake=1;
 burst(g.x,g.y,'sp',50);$('#app').classList.remove('flash');void $('#app').offsetWidth;$('#app').classList.add('flash');
 snd(220,.7,'sawtooth',.12,40);hap('heavy');toast('🔥 Burned! Round lost');goUI();setTimeout(reset,2200)}
function reset(){st='idle';step=-1;broke=null;fallP=null;hopP=null;stepping=false;setMult(1);goUI();$('#tm').textContent='READY'}
$('#go').onclick=start;
$('#asw').onclick=()=>{auto=!auto;syncAuto();snd(600,.06,'square',.04)};
$('#at').onclick=()=>{ai=(ai+1)%ADAPTER.autoRung.length;syncAuto();snd(600,.06,'square',.04)};
const setBet=d=>{if(st!='idle')return;bi=Math.max(0,Math.min(ADAPTER.bets.length-1,bi+d));bet=ADAPTER.bets[bi];$('#bv').textContent=fmt(bet);snd(400+bi*60,.06,'square',.04);hap('light')};
$('#minus').onclick=()=>setBet(-1);$('#plus').onclick=()=>setBet(1);
$('#info').onclick=()=>modal('<h2>📊 Game Info</h2><p>Press Start Game and the rocket hops up the lava platforms: '+MUL.map(mf).join(' → ')+'.</p><p>Tap Cash Out any time to bank your current multiplier. If a platform crumbles, the round is lost.</p><p>Auto Cash Out banks your win when the chosen multiplier is reached.</p><p style="opacity:.7">Every hop is decided by the server. Multipliers include the configured house edge.</p>');
$('#bk').onclick=()=>H&&H.exit('lobby');
$('[data-n=home]').onclick=()=>H&&H.exit('lobby');
$('[data-n=games]').onclick=()=>H&&H.exit('lobby');
$('[data-n=rank]').onclick=()=>modal('<h2>🏆 Top Recent Wins</h2>'+(sorted().length?'':'<p>No wins yet - be the first!</p>')+sorted().slice(0,10).map((p,i)=>`<p>${i+1}. ${p.e} ${p.n} — <b>${p.m.toFixed(2)}x</b></p>`).join(''));
$('#me').onclick=()=>H&&H.exit('profile');
$('#wallet').onclick=()=>H&&H.openWallet();
$('#menu').onclick=()=>modal(`<h2>☰ Menu</h2><button id="sndt" class="mb">🔊 Sound: ${soundOn?'ON':'OFF'}</button>`);

/* ---- canvases ---- */
const BG=$('#bg'),g=BG.getContext('2d'),F=$('#fx'),f=F.getContext('2d');
let dpr=1,BW=1,BH=1,SX=0,SY=0,SW=1,SH=1,tt=0,shake=0,roar=0,hopP=null,fallP=null,broke=null;const P=[];
function fit(){dpr=Math.min(devicePixelRatio||1,2);[BG,F].forEach(c=>{c.width=innerWidth*dpr;c.height=innerHeight*dpr;c.getContext('2d').setTransform(dpr,0,0,dpr,0,0)});BW=innerWidth;BH=innerHeight;const r=$('#st').getBoundingClientRect();SX=r.left;SY=r.top;SW=r.width;SH=r.height;place()}
addEventListener('resize',fit);new ResizeObserver(fit).observe($('#st'));
const CX0=352,CW=1050,CH=785,REF=[[528,710],[742,645],[917,583],[1062,510],[1185,432],[1305,357]],ST0=[410,715];
let AX=0,AY=0,S=1,ART,DM,SM,ready=0;
const IMG=new Image();IMG.src='assets/art.jpg';
IMG.onload=()=>{const mk=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
 ART=mk(CW,CH);let a=ART.getContext('2d');a.drawImage(IMG,0,0);a.globalCompositeOperation='destination-in';
 let q=a.createLinearGradient(0,0,CW,0);q.addColorStop(0,'#0000');q.addColorStop(.02,'#000');q.addColorStop(.98,'#000');q.addColorStop(1,'#0000');a.fillStyle=q;a.fillRect(0,0,CW,CH);
 q=a.createLinearGradient(0,0,0,CH);q.addColorStop(0,'#0000');q.addColorStop(.02,'#000');q.addColorStop(.98,'#000');q.addColorStop(1,'#0000');a.fillStyle=q;a.fillRect(0,0,CW,CH);
 DM=mk(368,545);a=DM.getContext('2d');a.drawImage(IMG,0,115,368,545,0,0,368,545);a.globalCompositeOperation='destination-in';a.translate(190,290);a.scale(1,1.4);
 q=a.createRadialGradient(0,0,0,0,0,200);q.addColorStop(0,'#000');q.addColorStop(.7,'#000');q.addColorStop(1,'#0000');a.fillStyle=q;a.fillRect(-220,-300,440,600);
 SM=mk(32,20);SM.getContext('2d').drawImage(IMG,0,0,CW,CH,0,0,32,20);ready=1};
function place(){const land=BW>BH,u=Math.min(BW/160,BH/90);S=land?Math.max(u/10.45,SW/CW):SW/CW;AX=SX+SW/2-CW*S/2;AY=land?SY+SH/2-452*S:SY+(SH-CH*S)*.6}
const xy=(p)=>({x:AX+(p[0]-CX0)*S,y:AY+p[1]*S}),geo=i=>xy(i<0?ST0:REF[i]);
const E=[...Array(70)].map(()=>({x:rnd(),y:rnd(),v:.0006+rnd()*.0016,r:1+rnd()*2.4,p:rnd()*6}));
function flame(x,y,w,h,ph){const s=Math.sin(tt*.12+ph),k=1+.22*s;g.beginPath();g.moveTo(x-w/2,y);g.bezierCurveTo(x-w*.6,y-h*.4,x-w*.1+s*w*.2,y-h*.7,x+s*w*.25,y-h*k);g.bezierCurveTo(x+w*.15+s*w*.2,y-h*.6,x+w*.6,y-h*.4,x+w/2,y);g.closePath();
 const q=g.createLinearGradient(0,y,0,y-h);q.addColorStop(0,'#fff3a0');q.addColorStop(.35,'#ff9a1a');q.addColorStop(1,'#ff2a0000');g.fillStyle=q;g.fill()}
const glow=(x,y,r,c,a)=>{const q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,c);q.addColorStop(1,'#0000');g.globalAlpha=a;g.fillStyle=q;g.fillRect(x-r,y-r,r*2,r*2);g.globalAlpha=1};
function heroPos(){const o=58*S;if(fallP)return fallP;if(hopP){const t=Math.min(1,(performance.now()-hopP.t0)/520),e=t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;return{x:hopP.a.x+(hopP.b.x-hopP.a.x)*e,y:hopP.a.y+(hopP.b.y-hopP.a.y)*e-Math.sin(Math.PI*t)*90*S-o,t}}
 const p=geo(step);return{x:p.x,y:p.y-o-Math.sin(tt*.06)*2}}
/* The artwork has the 1.20x..10.00x plate labels baked in. The real ladder is RTP / reach probability at the configured house edge,
   so when the server's multipliers differ from the baked ones the labels are redrawn from the SERVER values (nothing is redrawn when they match). */
const BAKED=[1.2,1.5,2,3,5,10];
function plates(){if(MUL.length<6||MUL.every((m,i)=>Math.abs(m-BAKED[i])<.005))return;
 for(let i=0;i<6;i++){const p=geo(i),s=mf(MUL[i]),w=(s.length>5?150:130)*S,h=46*S;
  const q=g.createLinearGradient(0,p.y-h/2,0,p.y+h/2);q.addColorStop(0,'#4a3b33');q.addColorStop(1,'#241915');g.fillStyle=q;g.beginPath();g.roundRect(p.x-w/2,p.y-h/2,w,h,8*S);g.fill();
  g.font=`900 ${34*S}px "Arial Black",Impact,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';g.lineWidth=5*S;g.strokeStyle='#3a1a00';g.strokeText(s,p.x,p.y+2*S);
  const f=g.createLinearGradient(0,p.y-15*S,0,p.y+17*S);f.addColorStop(0,'#fff2a0');f.addColorStop(.5,'#ffc619');f.addColorStop(1,'#d98a00');g.fillStyle=f;g.fillText(s,p.x,p.y+2*S)}}
function drawScene(dt){tt+=dt;shake*=.94;roar*=.96;g.save();g.fillStyle='#120408';g.fillRect(0,0,BW,BH);if(!ready){g.restore();return}
 g.imageSmoothingEnabled=true;g.drawImage(SM,0,0,BW,BH);g.fillStyle='#0007';g.fillRect(0,0,BW,BH);
 if(shake>.02)g.translate((rnd()-.5)*shake*12,(rnd()-.5)*shake*12);
 const W=CW*S;g.drawImage(ART,0,0,CW,700,AX,AY,W,700*S);
 for(let y=700;y<CH;y+=6){const o=Math.sin(tt*.06+y*.08)*1.8*S;g.drawImage(ART,0,y,CW,6,AX+o,AY+y*S,W,6*S+.6)}
 plates();
 const pvx=AX+190*S,pvy=AY+640*S,br=1+.012*Math.sin(tt*.045)+roar*.07;g.save();g.translate(pvx,pvy);g.scale(br,br);g.drawImage(DM,AX-pvx,AY+115*S-pvy,368*S,545*S);
 if(roar>.05){g.globalCompositeOperation='lighter';g.globalAlpha=roar*.5;g.drawImage(DM,AX-pvx,AY+115*S-pvy,368*S,545*S)}g.restore();
 g.globalCompositeOperation='lighter';const pu=.55+.35*Math.sin(tt*.08)+roar;
 [[160,252],[222,246]].forEach(([a,b])=>glow(AX+a*S,AY+b*S,(24+roar*30)*S,'#ffe27a',Math.min(1,pu)));glow(AX+281*S,AY+430*S,50*S,'#ffb02a',.35+.25*Math.sin(tt*.1));glow(AX+150*S,AY+560*S,70*S,'#ff7a1a',.3+.2*Math.sin(tt*.13));
 g.globalAlpha=.55;for(let i=0;i<16;i++)flame(AX+i*W/15,AY+CH*S-4,W/11,S*(70+40*Math.sin(i*2.3)),i);g.globalAlpha=1;
 for(let i=0;i<6;i++)if(i<=step||(hopP&&hopP.k===i)){const p=geo(i);g.fillStyle=`rgba(255,210,70,${.22+.12*Math.sin(tt*.12+i)})`;g.beginPath();g.roundRect(p.x-64*S,p.y-27*S,128*S,54*S,12*S);g.fill()}
 E.forEach(e=>{e.y-=e.v*dt;e.x+=Math.sin(tt*.03+e.p)*.0004;if(e.y<-.02){e.y=1.02;e.x=rnd()}g.fillStyle=`rgba(255,${140+e.p*20|0},40,${.5+.5*Math.sin(tt*.1+e.p)})`;g.beginPath();g.arc(SX+e.x*SW,SY+e.y*SH,e.r*Math.max(.6,S),0,7);g.fill()});
 g.globalCompositeOperation='source-over';
 const h=heroPos();
 if(fallP){fallP.vy+=SH*.0012*dt;fallP.x+=fallP.vx*dt;fallP.y+=fallP.vy*dt;fallP.r+=.2*dt;if(fallP.y>AY+735*S&&!fallP.d){fallP.d=1;burst(fallP.x,AY+740*S,'sp',60);snd(120,.5,'sawtooth',.1,40)}}
 if(hopP&&h.t>=1){const r=hopP.res;hopP=null;r&&r()}
 if(!(fallP&&fallP.d)){const hs=56*S;g.save();g.translate(h.x,h.y);if(fallP)g.rotate(fallP.r);g.globalCompositeOperation='lighter';flame(-hs*.2,hs*.3,hs*.6,hs*1.1,7);g.globalCompositeOperation='source-over';g.font=`${hs}px serif`;g.textAlign='center';g.textBaseline='middle';g.fillText('🚀',0,0);g.restore();
  if(st=='run'&&rnd()<.5)P.push({x:h.x-hs*.2,y:h.y+hs*.3,vx:(rnd()-.5)*2,vy:1+rnd()*2,t:'sp',l:1,r:2+rnd()*3,ph:0,c:'hsl(30,100%,60%)'})}
 g.restore()}

function burst(x,y,t,n){for(let i=0;i<n;i++){const a=rnd()*6.283,s=2+rnd()*(t=='sp'?6:9);P.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-(t=='sp'?1:6),t,l:1,r:t=='coin'?7+rnd()*5:t=='rock'?4+rnd()*6:2+rnd()*3,ph:rnd()*6,c:`hsl(${[48,30,15,55,5][i%5]},100%,60%)`})}}
const rain=n=>{for(let i=0;i<n;i++)P.push({x:rnd()*BW,y:-20-rnd()*300,vx:(rnd()-.5)*2,vy:2+rnd()*3,t:'coin',l:1,r:7+rnd()*5,ph:rnd()*6})};
function drawFX(dt){f.clearRect(0,0,BW,BH);
 for(let i=P.length-1;i>=0;i--){const p=P[i];p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=(p.t=='sp'?.06:.28)*dt;p.vx*=.99;p.ph+=.2*dt;p.l-=(p.t=='sp'?.02:.004)*dt;
  if(p.l<=0||p.y>BH+30){P.splice(i,1);continue}f.globalAlpha=Math.min(1,p.l*2);
  if(p.t=='coin'){f.fillStyle='#ffc61f';f.strokeStyle='#b36a00';f.lineWidth=2;f.beginPath();f.ellipse(p.x,p.y,p.r*Math.abs(Math.cos(p.ph))+.5,p.r,0,0,7);f.fill();f.stroke()}
  else if(p.t=='rock'){f.fillStyle='#3a2a44';f.save();f.translate(p.x,p.y);f.rotate(p.ph);f.fillRect(-p.r,-p.r,p.r*2,p.r*2);f.restore()}
  else{f.globalCompositeOperation='lighter';f.fillStyle=p.c;f.beginPath();f.arc(p.x,p.y,p.r*p.l,0,7);f.fill();f.globalCompositeOperation='source-over'}}
 f.globalAlpha=1}
let last=performance.now();
function loop(t){const dt=Math.min(2.5,(t-last)/16.67);last=t;drawScene(dt);drawFX(dt);requestAnimationFrame(loop)}

drawPL();syncAuto();goUI();fit();$('#bv').textContent=fmt(bet);$('#lwv').textContent=fmt(0);
requestAnimationFrame(loop);
(async()=>{await syncBal();$('#bal').textContent=fmt(bal);$('#blv').textContent=fmt(bal);shown=bal;loadLive();if(BOOT.resume)adopt(BOOT.resume)})();
