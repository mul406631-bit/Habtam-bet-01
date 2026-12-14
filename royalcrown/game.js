/* Tolo Birr - Royal Crown (slot_11): animated stage, REAL betting.
   This file decides NOTHING: every spin (base spin + each free spin), the reel stops, the winning lines, the payout and the balance come from the
   server round through window.parent.__rcHost (kdm_royalcrown.js -> /games/slot_11/round/start + /action).
   No local balance, no local paytable, no random result, no fake jackpots, no fake winners, no demo credit. Randomness below is blur filler on the spinning reels
   and sparkles only. The artwork (plate, symbols, lights, win presentation) is the Royal Crown demo as sent. */
(()=>{'use strict';
const W=1672,HH=941,PI=Math.PI,R=Math.random,$=i=>document.getElementById(i),cv=$('c'),c=cv.getContext('2d'),st=$('stage');
const HOST=(()=>{try{return window.parent&&window.parent!==window&&window.parent.__rcHost}catch(e){return null}})();
if(!HOST){document.body.innerHTML='<p style="color:#fff;padding:24px;font:700 18px Arial">Open Royal Crown from the Tolo Birr lobby.</p>';throw new Error('Royal Crown: no host')}
const BOOT=HOST.boot,T=BOOT.table||null,LINES=BOOT.lines,BETS=BOOT.bets.slice();
const UNIT='Br';
const fmt=n=>Number(n||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const short=n=>Number(n)>=10?Math.round(Number(n)).toLocaleString('en-US'):Number(n||0).toFixed(2);
const cl=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,sm=t=>t*t*(3-2*t);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const TG=(()=>{try{return window.parent.Telegram.WebApp}catch(e){return null}})();
const buzz=t=>{try{TG&&TG.HapticFeedback&&TG.HapticFeedback.impactOccurred(t||'light')}catch(e){}};
const vib=p=>{try{navigator.vibrate&&navigator.vibrate(p)}catch(e){}};
const store={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};
const BULBS=[[359, 586], [343, 573], [371, 548], [360, 546], [345, 511], [374, 513], [364, 510], [368, 476], [354, 471], [379, 477], [345, 467], [345, 447], [374, 445], [346, 425], [353, 422], [379, 422], [350, 405], [355, 401], [397, 409], [389, 401], [352, 383], [373, 380], [418, 392], [443, 394], [478, 393], [517, 394], [562, 394], [606, 394], [646, 394], [686, 395], [727, 394], [785, 395], [825, 394], [869, 394], [905, 394], [942, 380], [949, 381], [943, 395], [985, 395], [1026, 395], [1064, 394], [1096, 395], [1140, 395], [1164, 395], [1183, 395], [1224, 394], [1250, 382], [1266, 394], [1312, 390], [1340, 380], [1307, 402], [1301, 410], [1334, 402], [1321, 422], [1367, 419], [1326, 446], [1342, 448], [1333, 477], [1347, 474], [1322, 480], [1338, 509], [1352, 507], [1327, 512], [1369, 507], [1356, 545], [1342, 547], [1331, 548], [1345, 587], [1359, 587], [1365, 602], [1360, 634], [1345, 633], [1343, 676], [1340, 710], [1364, 722], [1357, 727], [1356, 735], [1368, 746], [1356, 747], [1326, 738], [1335, 741], [1313, 772], [1320, 781], [1325, 791], [1343, 804], [1274, 789], [1302, 806], [1227, 790], [1208, 790], [1200, 790], [1219, 806], [1171, 804], [1146, 791], [1109, 791], [1125, 805], [1080, 793], [1054, 792], [1027, 793], [1017, 805], [985, 793], [933, 793], [901, 790], [895, 784], [895, 804], [889, 792], [862, 792], [835, 792], [811, 792], [783, 795], [784, 788], [783, 783], [771, 804], [774, 791], [730, 792], [700, 791], [680, 791], [651, 805], [651, 791], [637, 794], [631, 791], [608, 792], [583, 791], [559, 800], [559, 791], [526, 804], [525, 791], [494, 799], [490, 790], [430, 797], [441, 789], [389, 771], [378, 738], [367, 740], [364, 711], [360, 677], [346, 678], [341, 643], [358, 633]];
const CXS=[483,667,851,1035,1220],CYS=[478,596,714],CELL=118,RX=[[395,578],[578,758],[758,940],[940,1118],[1118,1295]],WY0=432,WY1=762;
/* art order as sent (index = picture). Server symbols -> art: a cherry, b melon, c bell, d BAR, e SEVEN (top), W = DIAMOND (wild, reels 2-4), S = CROWN (scatter, 3+ = free spins).
   grape and plum are spin-blur filler only (the server has no such symbol). */
const SYM=['seven','crown','diamond','bar','bell','melon','grape','plum','cherry'];
const SV={a:'cherry',b:'melon',c:'bell',d:'bar',e:'seven'};
const WGT=[5,5,7,9,12,14,14,16,18],WS=WGT.reduce((a,b)=>a+b,0);          /* blur filler weights (visual only) */
const LCOL=['#ffe14a','#ff5a5a','#5aff7a','#5ab4ff','#d27aff','#ffa84a','#6ad5ff','#ff9aff','#a8ff6a','#ffffff'];
const VMAX=22;
const CHIPS=[[525,1],[651,5],[774,10],[896,50],[1018,100]];
const pay=(s,n)=>T&&T.pay&&T.pay[s]?Number(T.pay[s][n])/10:0;              /* server table is x LINE bet; 10 lines -> x total bet */
const sumOf=ws=>(ws||[]).reduce((a,w)=>a+Number(w.amount||0),0);
const INIT=[[0,1,2,8,7],[4,5,3,0,1],[8,6,4,5,6]];                           /* the demo's first picture (no winning line) */
const S={bal:0,bs:0,bet:BOOT.defaultBet,snd:store.get('lb_rc_snd')!=='0',turbo:store.get('lb_rc_turbo')==='1',rc:store.get('lb_rc_rc')!=='0',
  state:'idle',clock:0,win:0,lines:[],cells:[],t0:0,pt:0,big:0,title:'',lab:'WIN',antic:0,anticPlan:false,fs:null,flash:0,grid:INIT,
  busy:false,ready:false,slam:false,slamPending:false,autoLeft:0,loaded:false,wag:0,net:0,hist:[],T0:Date.now(),lastRC:Date.now(),spinStart:0,onAllStopped:null,presentDone:null};
let Q=1;
function fit(){const w=innerWidth,h=innerHeight,r=h>w*1.05,k=r?Math.min(h/W,w/HH):Math.min(w/W,h/HH);st.style.transform='translate(-50%,-50%) '+(r?'rotate(90deg) ':'')+'scale('+k+')';
  Q=Math.min(2,k*(devicePixelRatio||1));cv.width=Math.round(W*Q);cv.height=Math.round(HH*Q);c.setTransform(Q,0,0,Q,0,0)}
addEventListener('resize',fit);fit();

/* audio */
let ac;const wake=()=>{try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();ac.resume()}catch(e){}};
function tone(ty,f1,f2,d,v,dl){if(!S.snd||!ac)return;try{const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+(dl||0);o.connect(g);g.connect(ac.destination);o.type=ty;o.frequency.setValueAtTime(f1,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,f2),t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.start(t);o.stop(t+d)}catch(e){}}
function noise(d,f,v,dl){if(!S.snd||!ac)return;try{const n=ac.sampleRate*d|0,b=ac.createBuffer(1,n,ac.sampleRate),a=b.getChannelData(0);for(let i=0;i<n;i++)a[i]=(R()*2-1)*Math.sin(PI*i/n);const s=ac.createBufferSource(),fl=ac.createBiquadFilter(),g=ac.createGain();fl.type='bandpass';fl.frequency.value=f;s.buffer=b;g.gain.value=v;s.connect(fl);fl.connect(g);g.connect(ac.destination);s.start(ac.currentTime+(dl||0))}catch(e){}}
let spinNode;function spinSnd(on){if(!ac)return;try{if(on&&!spinNode&&S.snd){const n=ac.sampleRate|0,b=ac.createBuffer(1,n,ac.sampleRate),a=b.getChannelData(0);let p=0;for(let i=0;i<n;i++){p=p*.9+(R()*2-1)*.1;a[i]=p*3*(.6+.4*Math.sin(i/n*PI*2*14))}const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=b;s.loop=true;f.type='lowpass';f.frequency.value=1300;g.gain.value=.16;s.connect(f);f.connect(g);g.connect(ac.destination);s.start();spinNode={s,g}}
else if(!on&&spinNode){spinNode.g.gain.setTargetAtTime(0,ac.currentTime,.05);const s=spinNode.s;setTimeout(()=>{try{s.stop()}catch(e){}},300);spinNode=null}}catch(e){}}
const SN={tick:()=>tone('sine',700,900,.07,.05),start:()=>{tone('sawtooth',200,500,.25,.06);noise(.3,1800,.12)},stop:()=>{tone('sine',150,45,.18,.3);noise(.08,700,.2)},coin:()=>tone('sine',1200,1800,.12,.07),
win:a=>{[0,1,2,3,4].forEach(i=>tone('triangle',520*Math.pow(1.26,i),520*Math.pow(1.26,i)*1.02,.25,.1,i*.09))},big:()=>{[0,1,2,3,4,5,6,7].forEach(i=>tone('triangle',330*Math.pow(1.19,i),330*Math.pow(1.19,i)*1.02,.4,.12,i*.11));noise(1.6,2200,.25)},roar:()=>{tone('sawtooth',160,55,.9,.22);tone('sawtooth',210,70,.9,.14);noise(1.1,380,.3)},antic:()=>{tone('sine',90,90,.16,.35);tone('sine',90,90,.16,.35,.22)}};
const snd=k=>SN[k]&&SN[k]();

/* assets */
const NAMES=SYM.map(s=>'f_'+s+'.png').concat(['plate.jpg','shade.png','av1.png','av2.png','av3.png','av4.png','av5.png']);
const IM={};let left=NAMES.length;NAMES.forEach(n=>{const i=new Image();i.onload=i.onerror=()=>{if(--left===0)boot()};i.src='assets/'+n;IM[n]=i});
const mk=(w,h,fn)=>{const k=document.createElement('canvas');k.width=w;k.height=h;fn(k.getContext('2d'),w,h);return k};
let GLOW,STAR;
function mkSprites(){GLOW=mk(64,64,(x)=>{const g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,250,200,1)');g.addColorStop(.3,'rgba(255,200,80,.55)');g.addColorStop(1,'rgba(255,160,20,0)');x.fillStyle=g;x.fillRect(0,0,64,64)});
STAR=mk(64,64,(x)=>{x.translate(32,32);const g=x.createRadialGradient(0,0,0,0,0,10);g.addColorStop(0,'#fff');g.addColorStop(1,'rgba(255,230,120,0)');x.fillStyle=g;x.fillRect(-32,-32,64,64);x.fillStyle='rgba(255,245,200,.95)';[0,PI/2].forEach(a=>{x.save();x.rotate(a);x.beginPath();x.moveTo(-30,0);x.quadraticCurveTo(0,-2,30,0);x.quadraticCurveTo(0,2,-30,0);x.fill();x.restore()})})}

/* reels */
const hash=(r,k)=>{let h=(k*374761393+r*668265263+17)|0;h=(h^(h>>>13))*1274126177|0;h=h^(h>>>16);return Math.abs(h)};
const pick=h=>{let v=h%WS;for(let i=0;i<9;i++){if((v-=WGT[i])<0)return i}return 8};
const rs=[0,1,2,3,4].map(()=>({P:20,v:0,mode:'idle',fix:{},T:0,stopAt:Infinity,tgt:[0,0,0],tw:null,last:20,shake:0}));
rs.forEach((q,r)=>{for(let i=0;i<3;i++)q.fix[q.P-i]=INIT[i][r]});
const symAt=(r,k)=>{const f=rs[r].fix[k];return f!==undefined?f:pick(hash(r,k))};
const eob=u=>1+2.2*Math.pow(u-1,3)+1.2*Math.pow(u-1,2);
const allIdle=()=>rs.every(q=>q.mode==='idle');
function startReels(){S.spinStart=S.clock;S.ready=false;S.antic=0;S.anticPlan=false;rs.forEach(q=>{q.mode='accel';q.T=0;q.stopAt=Infinity;for(const k in q.fix)if(+k<q.P-10)delete q.fix[k]})}
function schedule(g,fast){                                           /* the server grid g is known: plant it and stop the reels one by one */
  const quick=fast||S.turbo||S.slamPending,first=Math.max(S.clock,S.spinStart+(quick?.5:.95)),gap=quick?.12:.42;
  let sc=0;for(let r=0;r<3;r++)for(let i=0;i<3;i++)if(g[i][r]===1)sc++;
  S.anticPlan=!quick&&sc>=2;
  rs.forEach((q,r)=>{q.tgt=[g[0][r],g[1][r],g[2][r]];q.stopAt=first+r*gap+(S.anticPlan?(r===3?.9:r===4?1.5:0):0)});
  S.grid=g;S.ready=true}
function runReels(g,fast){return new Promise(res=>{S.onAllStopped=res;schedule(g,fast)})}
function settleReels(){return new Promise(res=>{if(allIdle())return res();S.onAllStopped=res;S.slam=true;schedule(S.grid,true)})}
function beginStop(r){const q=rs[r],P1=Math.ceil(q.P+4);for(let i=0;i<3;i++)q.fix[P1-i]=q.tgt[i];const d=P1-q.P;q.tw={p0:q.P,p1:P1,t:0,T:cl(4.2*d/Math.max(8,q.v),.5,.9)*(S.turbo||S.slam?.7:1),last:q.P};q.mode='stop'}
function reelStopped(r){snd('stop');buzz('light');rs[r].shake=1;S.flash=.25;
  if(r===2&&S.anticPlan){S.antic=1;snd('antic')}
  if(allIdle()){spinSnd(false);S.antic=0;const f=S.onAllStopped;S.onAllStopped=null;if(f)f()}}
/* host grid: 5 reels x [top,mid,bottom] art names -> g[row][reel] picture ids */
function toGrid(cols){if(!Array.isArray(cols)||cols.length!==5)throw new Error('bad server grid');
  const g=[[],[],[]];cols.forEach((col,r)=>{if(!Array.isArray(col)||col.length!==3)throw new Error('bad server grid');col.forEach((n,i)=>{const k=SYM.indexOf(n);if(k<0)throw new Error('bad server symbol');g[i][r]=k})});return g}

/* particles */
const spk=[],coins=[];
function spawnCoins(n){for(let i=0;i<n;i++)coins.push({x:420+R()*880,y:-20-R()*300,vx:(R()-.5)*160,vy:100+R()*300,r:R()*6,vr:(R()-.5)*12})}
function sparkle(x,y,s){spk.push({x,y,t:0,s:s||1,l:.5+R()*.5})}

/* HUD text that shrinks to fit its plate */
const mc=document.createElement('canvas').getContext('2d');
function hud(e,txt,unit,base,maxw){const k=txt+'|'+unit+'|'+base;if(e._t===k)return;e._t=k;mc.font='900 '+base+'px "Roboto Condensed","Arial Narrow",Arial,sans-serif';
  const w=mc.measureText(txt).width+(unit?mc.measureText(unit).width*.5+8:0),fs=w>maxw?Math.max(12,Math.floor(base*maxw/w)):base;e.style.fontSize=fs+'px';e.innerHTML=unit?txt+'<em>'+unit+'</em>':txt}
const FSN=T&&T.free_spins?T.free_spins:8,FSM=T&&T.fs_mult?T.fs_mult:2;
/* the four prize boards show REAL server prizes at the current bet (no fake growing jackpot): 5 sevens / 5 bars / 5 bells / free spins */
const JP=[{id:'jg',mw:230,base:38,val:()=>T?fmt(S.bet*pay('e',5)):'-'},{id:'jm',mw:198,base:38,val:()=>T?fmt(S.bet*pay('d',5)):'-'},{id:'jn',mw:198,base:38,val:()=>T?fmt(S.bet*pay('c',5)):'-'},{id:'js',mw:170,base:35,val:()=>FSN+' SPINS \u00d7'+FSM,nounit:1}];
/* label pills baked once over the demo's four jackpot-board names (same pill shape + colour), so they name what the board really shows */
const PILLS=[{t:'5 SEVENS',x:1435,y:170,w:150,h:40,c:['#e01418','#8e0009'],tc:'#ffe44a'},{t:'5 BARS',x:1435,y:275,w:152,h:38,c:['#a312c4','#5b0a78'],tc:'#fff'},{t:'5 BELLS',x:1437,y:369,w:148,h:38,c:['#1f56e8','#0b2c94'],tc:'#fff'},{t:'FREE SPINS',x:1454,y:457,w:122,h:38,c:['#1aa81c','#0a6410'],tc:'#fff'}];
let PLATE=null;
function bakePlate(){PLATE=mk(W,HH,(x)=>{x.drawImage(IM['plate.jpg'],0,0);PILLS.forEach(p=>{const g=x.createLinearGradient(0,p.y,0,p.y+p.h);g.addColorStop(0,p.c[0]);g.addColorStop(1,p.c[1]);x.fillStyle=g;x.beginPath();if(x.roundRect)x.roundRect(p.x,p.y,p.w,p.h,16);else x.rect(p.x,p.y,p.w,p.h);x.fill();
  x.font='900 30px "Roboto Condensed","Arial Narrow",Arial,sans-serif';let fs=30;while(fs>14&&x.measureText(p.t).width>p.w-14){fs--;x.font='900 '+fs+'px "Roboto Condensed","Arial Narrow",Arial,sans-serif'}
  x.textAlign='center';x.textBaseline='middle';x.lineJoin='round';x.lineWidth=5;x.strokeStyle='rgba(40,0,0,.55)';x.strokeText(p.t,p.x+p.w/2,p.y+p.h/2+2);x.fillStyle=p.tc;x.fillText(p.t,p.x+p.w/2,p.y+p.h/2+2)})})}

/* update */
function upd(dt){S.clock+=dt;S.flash=Math.max(0,S.flash-dt*3);
rs.forEach((q,r)=>{q.shake=Math.max(0,q.shake-dt*5);
if(q.mode==='accel'){q.T+=dt;const u=Math.min(1,q.T/.3);q.v=VMAX*sm(u);q.P+=q.v*dt;if(u>=1)q.mode='run'}
else if(q.mode==='run'){q.P+=q.v*dt;if(S.ready&&(S.clock>=q.stopAt||S.slam))beginStop(r)}
else if(q.mode==='stop'){const tw=q.tw;tw.t+=dt;const u=Math.min(1,tw.t/tw.T);const np=tw.p0+(tw.p1-tw.p0)*eob(u);q.v=Math.abs(np-q.P)/Math.max(dt,.001);q.P=np;if(u>=1){q.P=tw.p1;q.mode='idle';q.v=0;reelStopped(r)}}});
if(S.state==='present'&&S.clock-S.t0>S.pt){S.state='idle';S.lines=[];S.cells=[];S.big=0;const f=S.presentDone;S.presentDone=null;if(f)f()}
for(let i=coins.length-1;i>=0;i--){const o=coins[i];o.vy+=900*dt;o.x+=o.vx*dt;o.y+=o.vy*dt;o.r+=o.vr*dt;if(o.y>HH+30)coins.splice(i,1)}
for(let i=spk.length-1;i>=0;i--){spk[i].t+=dt;if(spk[i].t>spk[i].l)spk.splice(i,1)}
if(R()<dt*5)[[40,300,520,760],[1320,360,1600,760],[690,95,740,125],[920,85,1010,130],[420,300,520,380]].forEach(a=>{if(R()<.35)sparkle(a[0]+R()*(a[2]-a[0]),a[1]+R()*(a[3]-a[1]),.6+R()*.8)});
if(S.state==='present'&&S.cells.length&&R()<dt*30){const q=S.cells[Math.floor(R()*S.cells.length)];sparkle(CXS[q[0]]+(R()-.5)*120,CYS[q[1]]+(R()-.5)*90,1.1)}
{const sp=S.busy&&S.state!=='present'&&S.autoLeft===0?'flex':'none';if(upd.sp!==sp){upd.sp=sp;$('spinov').style.display=sp}const dm=S.state==='present'&&S.big?1:0;if(upd.dm!==dm){upd.dm=dm;$('hud').classList.toggle('dim',!!dm)}}
S.bs+=(S.bal-S.bs)*Math.min(1,dt*6);if(Math.abs(S.bal-S.bs)<.01)S.bs=S.bal;
hud($('bal'),fmt(S.bs),UNIT,29,172);JP.forEach(j=>hud($(j.id),j.val(),j.nounit||!T?'':UNIT,j.base,j.mw));hud($('betv'),fmt(S.bet),UNIT,46,176);
{const f=S.fs==null?'':'FREE SPINS LEFT '+S.fs+' \u00b7 wins \u00d7'+FSM,e=$('fsb');if(e._t!==f){e._t=f;e.textContent=f;e.style.display=f?'block':'none'}}}

/* drawing (the design, unchanged) */
function reel(r,t){const q=rs[r],[xa,xb]=RX[r],x0=xa+6,x1=xb-6;c.save();c.beginPath();c.rect(x0,WY0,x1-x0,WY1-WY0);c.clip();
c.fillStyle='#fff3d5';c.fillRect(x0,WY0,x1-x0,WY1-WY0);const sk=Math.sin(S.clock*60)*q.shake*2.5;c.translate(0,sk);
const bl=Math.min(46,q.v*2.2),P=q.P;
for(let k=Math.floor(P)-3;k<=Math.floor(P)+2;k++){const y=CYS[0]+(P-k)*CELL,im=IM['f_'+SYM[symAt(r,k)]+'.png'];if(y<WY0-90||y>WY1+90)continue;
if(bl>5){c.globalAlpha=.38;c.drawImage(im,CXS[r]-86,y-60-bl,172,120);c.drawImage(im,CXS[r]-86,y-60+bl,172,120);c.globalAlpha=.8;c.drawImage(im,CXS[r]-86,y-60-bl/2,172,120);c.globalAlpha=1}
c.drawImage(im,CXS[r]-86,y-60,172,120)}
if(bl>8){const g=c.createLinearGradient(0,WY0,0,WY1);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.5,'rgba(255,255,255,'+Math.min(.25,bl/200)+')');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(x0,WY0,x1-x0,WY1-WY0)}
c.restore()}
function shadeOver(){c.save();c.globalCompositeOperation='multiply';RX.forEach(([xa,xb])=>{c.save();c.beginPath();c.rect(xa+6,WY0,xb-xa-12,WY1-WY0);c.clip();c.drawImage(IM['shade.png'],395,WY0);c.restore()});c.restore()}
function glow(x,y,r,a){const o=c.globalAlpha;c.globalAlpha=a;c.drawImage(GLOW,x-r,y-r,r*2,r*2);c.globalAlpha=o}
function draw(t){c.globalAlpha=1;c.globalCompositeOperation='source-over';c.drawImage(PLATE||IM['plate.jpg'],0,0);
for(let r=0;r<5;r++)reel(r,t);shadeOver();
// bulbs chase
c.globalCompositeOperation='lighter';const win=S.state==='present'&&S.win>0,sp=S.state==='spin'?9:win?14:3;
for(let i=0;i<BULBS.length;i++){const b=BULBS[i],ph=(Math.sin(t*sp-i*.32)+1)/2;glow(b[0],b[1],12+ph*8,(win?.55+.45*Math.sin(t*16):.18+ph*.55)*(S.antic&&S.state==='spin'?(Math.sin(t*20)>0?1:.3):1))}
// king aura
const ka=win?.1+.07*Math.sin(t*6)+S.big*.04:.04+.03*Math.sin(t*1.5);glow(955,230,300,ka);glow(706,160,90,.15+.15*Math.sin(t*2.2));
// sweeping light
const sx=((t*140)%2600)-500;const g=c.createLinearGradient(sx,0,sx+160,260);g.addColorStop(0,'rgba(255,240,180,0)');g.addColorStop(.5,'rgba(255,240,180,.12)');g.addColorStop(1,'rgba(255,240,180,0)');c.fillStyle=g;c.fillRect(sx-200,0,520,420);
// chip selection ring
const ci=CHIPS.findIndex(q=>Math.abs(q[1]-S.bet)<1e-9);if(ci>=0){const cx=CHIPS[ci][0];c.globalCompositeOperation='lighter';c.strokeStyle='rgba(255,230,120,'+(.55+.3*Math.sin(t*6))+')';c.lineWidth=6;c.beginPath();c.arc(cx,857,62+Math.sin(t*6)*2,0,7);c.stroke();glow(cx,857,80,.16);c.globalCompositeOperation='source-over'}
// win presentation (what the server paid)
if(win){const e=S.clock-S.t0,pulse=1+.08*Math.sin(e*9);
c.save();c.beginPath();c.rect(395,WY0,900,WY1-WY0);c.clip();
S.lines.forEach(L=>{const col=LCOL[L.i%LCOL.length];c.strokeStyle=col;c.lineWidth=9;c.lineJoin='round';c.globalAlpha=.55+.35*Math.sin(e*8+L.i);c.shadowColor=col;c.shadowBlur=18;c.beginPath();for(let r=0;r<L.n;r++){const x=CXS[r],y=CYS[LINES[L.i][r]];r?c.lineTo(x,y):c.moveTo(x,y)}c.stroke();c.shadowBlur=0;c.globalAlpha=1});
c.globalCompositeOperation='lighter';S.cells.forEach(([r,row])=>{glow(CXS[r],CYS[row],95+8*Math.sin(e*9),.55)});c.globalCompositeOperation='source-over';
S.cells.forEach(([r,row])=>{const im=IM['f_'+SYM[S.grid[row][r]]+'.png'];c.save();c.translate(CXS[r],CYS[row]);c.scale(pulse,pulse);c.drawImage(im,-86,-60,172,120);c.restore()});c.restore();
if(!S.big){const a=cl(Math.min(e*4,(S.pt-e)*3),0,1);c.save();c.globalAlpha=a;c.translate(845,372);const s2=1+Math.max(0,.3-e)*2;c.scale(s2,s2);c.fillStyle='rgba(30,5,50,.86)';c.strokeStyle='#ffc61e';c.lineWidth=5;c.beginPath();c.roundRect?c.roundRect(-210,-44,420,88,34):c.rect(-210,-44,420,88);c.fill();c.stroke();c.textAlign='left';c.font='900 30px "Trebuchet MS",Arial';c.fillStyle='#ffe9a0';c.fillText(S.lab,-186,10);c.textAlign='right';c.font='900 52px "Trebuchet MS",Arial';c.lineWidth=8;c.strokeStyle='#5a2a00';const tx=fmt(Math.min(S.win,S.win*e*1.6));c.strokeText(tx,188,18);c.fillStyle='#ffd23a';c.fillText(tx,188,18);c.restore()}}
// sparkles
c.globalCompositeOperation='lighter';spk.forEach(o=>{const u=o.t/o.l,s=(u<.5?u*2:(1-u)*2)*60*o.s;c.save();c.translate(o.x,o.y);c.rotate(o.t*2);c.globalAlpha=.95;c.drawImage(STAR,-s/2,-s/2,s,s);c.restore()});c.globalCompositeOperation='source-over';
if(S.flash>0){c.fillStyle='rgba(255,240,180,'+S.flash*.12+')';c.fillRect(395,WY0,900,WY1-WY0)}
coins.forEach(o=>{c.save();c.translate(o.x,o.y);c.scale(Math.abs(Math.cos(o.r))*.8+.2,1);const gg=c.createRadialGradient(-4,-4,1,0,0,16);gg.addColorStop(0,'#fff0a0');gg.addColorStop(1,'#e08a00');c.fillStyle=gg;c.beginPath();c.arc(0,0,16,0,7);c.fill();c.strokeStyle='#a85a00';c.lineWidth=2.5;c.stroke();c.restore()});
if(S.state==='present'&&S.big){const e=S.clock-S.t0,a=cl(Math.min(e*3,(S.pt-e)*2.5),0,1);c.save();c.globalAlpha=a*.55;c.fillStyle='#1a0030';c.fillRect(0,0,W,HH);c.globalAlpha=a;c.translate(836,460);c.globalCompositeOperation='lighter';c.save();c.rotate(t*.5);for(let i=0;i<14;i++){c.rotate(PI/7);const gr=c.createLinearGradient(0,0,0,420);gr.addColorStop(0,'rgba(255,220,100,.35)');gr.addColorStop(1,'rgba(255,220,100,0)');c.fillStyle=gr;c.beginPath();c.moveTo(-24,0);c.lineTo(24,0);c.lineTo(70,420);c.lineTo(-70,420);c.fill()}c.restore();c.globalCompositeOperation='source-over';
const s3=1+Math.max(0,.5-e)*1.6+.03*Math.sin(t*8),ttl=S.title||['','BIG WIN','MEGA WIN','EPIC WIN'][S.big];c.scale(s3,s3);c.textAlign='center';c.font='italic 900 170px "Trebuchet MS",Arial';c.lineJoin='round';c.lineWidth=18;c.strokeStyle='#5a2a00';c.strokeText(ttl,0,-40);const g2=c.createLinearGradient(0,-170,0,0);g2.addColorStop(0,'#fff7a0');g2.addColorStop(.6,'#ffc61e');g2.addColorStop(1,'#e07a00');c.fillStyle=g2;c.fillText(ttl,0,-40);
c.font='900 100px "Trebuchet MS",Arial';c.lineWidth=12;const tx=fmt(S.win*sm(cl(e/Math.max(.5,S.pt-1),0,1)));c.strokeText(tx,0,110);c.fillStyle='#fff3b0';c.fillText(tx,0,110);c.restore()}}

/* UI helpers */
let tt;function toast(m,cls){const e=$('toast');e.textContent=m;e.className=cls||'';void e.offsetWidth;e.classList.add('show');clearTimeout(tt);tt=setTimeout(()=>e.classList.remove('show'),1800)}
const M=$('modal');
function modal(h){M.innerHTML='<div class="box">'+h+'<button class="x">OK</button></div>';M.classList.add('show')}
function closeModal(){M.classList.remove('show')}
M.onclick=e=>{if(e.target===M||e.target.classList.contains('x'))closeModal()};
const modalOpen=()=>M.classList.contains('show');
function setBal(v,instant){S.bal=v;if(instant||!S.loaded)S.bs=v}
function setAuto(){const e=$('autoov');e.style.display=S.autoLeft>0?'flex':'none';e.textContent=S.autoLeft>0?'Stop '+S.autoLeft:'Stop'}
function ui(){setAuto();$('mute').style.display=S.snd?'none':'block'}
function stopAuto(){S.autoLeft=0;ui()}
const locked=()=>S.busy||S.autoLeft>0;
const bi=()=>{let b=0;BETS.forEach((x,i)=>{if(Math.abs(x-S.bet)<Math.abs(BETS[b]-S.bet))b=i});return b};
function setBet(v){S.bet=v;snd('tick');buzz('light');ui()}

/* ---------- one real round: everything below is drawn from the server result ---------- */
function clearWin(){S.lines=[];S.cells=[];S.big=0;S.title=''}
function present(items,amount,label,fast){return new Promise(res=>{
  const its=items||[];S.lines=its.filter(w=>w.line>=0&&w.tag!=='scatter').map(w=>({i:w.line,n:w.count}));S.cells=[];its.forEach(w=>(w.cells||[]).forEach(q=>S.cells.push(q)));
  const ratio=amount/S.bet,jp=its.some(w=>w.symbol==='seven'&&w.count>=5);
  S.win=amount;S.lab=label||'WIN';S.big=jp?3:ratio>=50?3:ratio>=20?2:ratio>=8?1:0;S.title=jp?'JACKPOT':'';
  S.pt=S.big?(S.turbo||fast?3:4.2):(S.turbo||fast?1.2:2.2);S.t0=S.clock;S.state='present';S.presentDone=res;
  snd(S.big?'big':'win');if(S.big>=2)setTimeout(()=>snd('roar'),500);buzz(S.big?'heavy':'medium');vib(S.big?[20,20,40]:12);spawnCoins(S.big?90:18)})}
async function spin(){
  wake();
  if(S.busy){if(S.ready)S.slam=true;else S.slamPending=true;return false}
  if(modalOpen())return false;
  if(!S.loaded){try{const b=await HOST.balance();S.loaded=true;setBal(Number(b.balance)||0,true)}catch(e){}}
  if(S.bal<S.bet-1e-9){stopAuto();toast('Not enough balance','lose');vib([40,40]);return false}
  S.busy=true;S.state='spin';clearWin();S.slam=false;S.slamPending=false;
  const bet=S.bet,before=S.bal;let ok=true,payout=0,accepted=false;
  setBal(before-bet);S.wag+=bet;S.net-=bet;
  startReels();snd('start');buzz();spinSnd(true);ui();
  try{
    const res=await HOST.spin(bet);                                  /* the server round: RNG, payout, balance */
    const grid=toGrid(res&&res.grid);accepted=true;
    const cap=Math.max(0,Number(res.win)||0);let run=0;
    await runReels(grid,false);await sleep(200);
    const baseSum=Math.min(cap,sumOf(res.wins));
    if(baseSum>0){run=baseSum;setBal(before-bet+run);await present(res.wins,baseSum)}
    else if(res.scatters===2){toast('So close! One more crown!','lose');vib(10)}
    if(res.freeSpins&&res.freeSpins.length){
      const n=res.freeSpins.length;clearWin();S.state='idle';S.fs=n;ui();
      toast('🎁 '+n+' FREE SPINS · wins ×'+(T?T.fs_mult:2),'win');snd('big');buzz('heavy');vib([40,30,40,30,150]);spawnCoins(60);await sleep(S.turbo?1000:1700);
      for(let i=0;i<n;i++){
        const f=res.freeSpins[i];clearWin();S.state='spin';S.fs=n-i;
        startReels();await runReels(toGrid(f.grid),true);S.fs=n-i-1;S.state='idle';
        const fw=Math.max(0,Math.min(Number(f.win)||0,cap-run));
        if(fw>0){run+=fw;setBal(before-bet+run);await present(f.wins,fw,'WIN',true)}else await sleep(380)}
      S.fs=null;await sleep(300);
      if(cap>0)await present([],cap,'TOTAL')}
    payout=cap;S.net+=payout;
    const nb=Number(res.balance);setBal(isFinite(nb)?nb:before-bet+payout);
    S.hist.unshift({bet,win:payout});S.hist.length=Math.min(S.hist.length,30);
    if(payout>0)loadWinners();
  }catch(e){
    ok=false;stopAuto();await settleReels();S.fs=null;clearWin();S.state='idle';
    if(!accepted){S.wag-=bet;S.net+=bet}
    const m=String((e&&e.message)||e);toast(/insufficient/i.test(m)?'Not enough balance':m.slice(0,80),'lose');vib([40,40]);
    try{const b=await HOST.balance();setBal(Number(b.balance)||0)}catch(_){setBal(before)}
  }
  S.busy=false;S.state='idle';S.slam=false;S.slamPending=false;ui();
  if(ok&&S.autoLeft>0){
    S.autoLeft--;
    if(payout/bet>=20||S.bal<S.bet-1e-9||S.autoLeft===0||document.hidden){S.autoLeft=0;ui()}
    else{ui();await sleep(payout>0?(S.turbo?900:1500):(S.turbo?250:600));if(S.autoLeft>0&&!S.busy&&!document.hidden)spin();else{S.autoLeft=0;ui()}}}
  return ok}

/* ---------- buttons ---------- */
$('hMinus').onclick=()=>{wake();if(locked())return;setBet(BETS[Math.max(0,bi()-1)])};
$('hPlusB').onclick=()=>{wake();if(locked())return;setBet(BETS[Math.min(BETS.length-1,bi()+1)])};
$('hSpin').onclick=()=>{wake();if(S.autoLeft>0){stopAuto();toast('Auto Play stopped');return}if(S.busy){if(S.ready)S.slam=true;else S.slamPending=true;return}if(S.state==='present'){S.pt=0}spin()};
$('hMax').onclick=()=>{wake();if(locked())return;let m=BETS[0];BETS.forEach(x=>{if(x<=S.bal+1e-9)m=x});setBet(m);toast('Max bet '+fmt(S.bet)+' '+UNIT)};
$('hAuto').onclick=()=>{wake();
  if(S.autoLeft>0){stopAuto();toast('Auto Play stopped');return}if(S.busy)return;
  modal('<h2>Auto Play</h2><p>Spins automatically with the current bet (real money). It stops on a big win, when your balance is low, or on any error. At most 25 spins.</p>'+[5,10,25].map(n=>'<button class="mdl" data-n="'+n+'">'+n+' spins</button>').join(''));
  M.querySelectorAll('.mdl[data-n]').forEach(b=>b.onclick=()=>{S.autoLeft=+b.dataset.n;closeModal();ui();spin()})};
function guard(){if(S.busy){toast('Wait for the spin to finish','lose');return true}return false}
function goWallet(){if(guard())return;stopAuto();HOST.openWallet()}
function goExit(p){if(guard())return;stopAuto();HOST.exit(p)}
CHIPS.forEach((q,i)=>{$('c'+i).onclick=()=>{wake();if(locked())return;const v=q[1];if(BETS.some(x=>Math.abs(x-v)<1e-9))setBet(v);else toast('Bet '+v+' not available (min '+fmt(BETS[0])+', max '+fmt(BETS[BETS.length-1])+')','lose')}});
$('hPlus').onclick=()=>{wake();goWallet()};
$('hRank').onclick=()=>{wake();goExit('leaderboard')};
$('hSnd').onclick=()=>{wake();S.snd=!S.snd;store.set('lb_rc_snd',S.snd?'1':'0');if(!S.snd)spinSnd(false);ui();toast('Sound '+(S.snd?'ON':'OFF'))};
$('hBon').onclick=()=>{wake();modal('<h2>🎁 Bonuses</h2><p>👑 '+(T?'3 or more CROWNS anywhere start '+T.free_spins+' FREE SPINS with every line win ×'+T.fs_mult+'. Crowns also pay on their own.':'Free spins are not available right now.')+'</p><p>💎 The DIAMOND is WILD on reels 2, 3 and 4.</p><p>🎁 Daily rewards and invites are in the app menu.</p>')};
function info(){
  if(!T){modal('<h2>Game Info</h2><p>Paytable is not available right now.</p>');return}
  const row=k=>'<tr><td><img src="assets/f_'+SV[k]+'.png" alt="'+SV[k]+'"></td><td>'+[3,4,5].map(n=>n+'× '+fmt(S.bet*pay(k,n))).join(' • ')+'</td></tr>';
  modal('<h2>Paytable</h2><p>5 reels · 10 lines. Match 3, 4 or 5 symbols from the left on a payline. Wins below are for your current bet of <b>'+fmt(S.bet)+' '+UNIT+'</b>.</p><table>'+['e','d','c','b','a'].map(row).join('')+
    '<tr><td><img src="assets/f_diamond.png" alt="diamond"></td><td>WILD · reels 2-4 · substitutes for every symbol except the crown</td></tr>'+
    '<tr><td><img src="assets/f_crown.png" alt="crown"></td><td>SCATTER · anywhere · '+[3,4,5].map(n=>n+'× '+fmt(S.bet*Number(T.scatter[n]))).join(' • ')+'</td></tr></table>'+
    '<p>3 or more crowns anywhere = <b>'+T.free_spins+' FREE SPINS</b>, every line win ×'+T.fs_mult+'. Free spins cost nothing extra.</p><p class="note">Every spin is a real round decided by the server and paid to your real wallet. Tap Stop to stop the reels quickly; Auto Play runs at most 25 spins.</p>')}
function settings(){
  const mins=Math.floor((Date.now()-S.T0)/6e4);
  modal('<h2>Menu</h2><button class="mdl '+(S.snd?'on':'')+'" id="s1">Sound: '+(S.snd?'On':'Off')+'</button><button class="mdl '+(S.turbo?'on':'')+'" id="s2">Turbo spin: '+(S.turbo?'On':'Off')+'</button><button class="mdl '+(S.rc?'on':'')+'" id="s6">Time check every 15 min: '+(S.rc?'On':'Off')+'</button>'+
    '<button class="mdl sec" id="s4">Game info / Paytable</button><button class="mdl sec" id="s5">My history</button><button class="mdl sec" id="s7">Wallet</button><button class="mdl sec" id="s8">Back to lobby</button><p class="note">Playing for '+mins+' min · wagered '+fmt(S.wag)+' · net '+(S.net>=0?'+':'')+fmt(S.net)+'</p>');
  $('s1').onclick=()=>{S.snd=!S.snd;store.set('lb_rc_snd',S.snd?'1':'0');if(!S.snd)spinSnd(false);ui();settings()};
  $('s2').onclick=()=>{S.turbo=!S.turbo;store.set('lb_rc_turbo',S.turbo?'1':'0');settings()};
  $('s6').onclick=()=>{S.rc=!S.rc;store.set('lb_rc_rc',S.rc?'1':'0');settings()};
  $('s4').onclick=info;
  $('s5').onclick=()=>modal('<h2>My history</h2>'+(S.hist.length?'<table><tr><th>Bet</th><th>Win</th></tr>'+S.hist.map(h=>'<tr><td>'+fmt(h.bet)+'</td><td class="'+(h.win?'win':'lose')+'">'+(h.win?'+'+fmt(h.win):'-')+'</td></tr>').join('')+'</table>':'<p>No spins yet.</p>'));
  $('s7').onclick=()=>{closeModal();goWallet()};$('s8').onclick=()=>{closeModal();goExit('lobby')}}
$('hMenu').onclick=()=>{wake();settings()};
cv.addEventListener('pointerdown',()=>{wake();if(S.state==='present'&&S.big)S.pt=Math.min(S.pt,S.clock-S.t0+.2)});   /* tap skips a big-win show; tapping the reels never starts a spin */
addEventListener('keydown',e=>{if((e.code==='Space'||e.key===' ')&&!e.repeat&&!modalOpen()){e.preventDefault();$('hSpin').click()}});
addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopAuto()});
setInterval(()=>{if(S.rc&&!S.busy&&!modalOpen()&&Date.now()-S.lastRC>9e5){S.lastRC=Date.now();S.autoLeft=0;ui();
  modal('<h2>Time check</h2><p>You have been playing for '+Math.floor((Date.now()-S.T0)/6e4)+' minutes.</p><p>Wagered '+fmt(S.wag)+' • Net '+(S.net>=0?'+':'')+fmt(S.net)+'</p><p>Take a break whenever you like.</p>')}},10000);

/* ---------- recent winners: the real server list ---------- */
function loadWinners(){
  return Promise.resolve().then(()=>HOST.recent()).catch(()=>[]).then(w=>{
    const box=$('wins');box.innerHTML='';
    if(!w||!w.length){const d=document.createElement('div');d.className='wr empty';d.style.top='0px';const s=document.createElement('span');s.textContent='No big wins yet';d.appendChild(s);box.appendChild(d);return}
    w.slice(0,5).forEach((x,i)=>{const d=document.createElement('div');d.className='wr';d.style.top=(i*71)+'px';
      const im=document.createElement('img');im.src='assets/av'+(1+i%5)+'.png';im.alt='';const sp=document.createElement('span'),b=document.createElement('b'),em=document.createElement('em');
      sp.textContent=String(x.name||'Player').replace(/[<>&"']/g,'').slice(0,14);b.textContent=short(x.amount);em.textContent=UNIT;b.appendChild(em);d.appendChild(im);d.appendChild(sp);d.appendChild(b);box.appendChild(d)})})}

/* boot + loop */
window.__rcState=()=>({busy:S.busy,fs:S.fs,win:S.win,bet:S.bet,autoLeft:S.autoLeft,state:S.state,big:S.big});   /* read-only QA view */
window.__rcView=()=>rs.map((q,r)=>[0,1,2].map(i=>SYM[symAt(r,Math.round(q.P)-i)]));   /* read-only QA view of what the reels show; it controls nothing */
let last=0;
function boot(){mkSprites();bakePlate();ui();loadWinners();st.style.visibility='visible';last=performance.now();requestAnimationFrame(loop)
  HOST.balance().then(b=>{S.loaded=true;setBal(Number(b.balance)||0,true)}).catch(()=>{})}
function loop(n){const dt=Math.min(.05,(n-last)/1000);last=n;upd(dt);draw(n/1000);requestAnimationFrame(loop)}
})();
