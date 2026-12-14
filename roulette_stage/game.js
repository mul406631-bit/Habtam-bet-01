/* Addis Casino - Roulette stage. The design is the AddisRoulette demo exactly as sent (plate.jpg, wheel, table, chips, buttons).
   REAL betting: every Spin is a normal server round on /games/roulette/round/start + /action, reached through window.parent.__rtHost
   (kdm_roulette_stage.js). The server engine is unchanged: American wheel (0 and 00 = 38 pockets), ONE bet per round, pays 36x / 3x / 2x gross,
   zero pockets lose every outside bet. This file never decides a number, a payout or the balance: it only replays what the server returned. */
const H = (() => { try { return window.parent && window.parent !== window && window.parent.__rtHost; } catch (e) { return null; } })();
const TG = (() => { try { return window.parent.Telegram.WebApp; } catch (e) { return null; } })();
const hap = t => { try { TG && TG.HapticFeedback && (t === 'light' ? TG.HapticFeedback.impactOccurred('light') : TG.HapticFeedback.notificationOccurred(t)); } catch (e) {} };

const $=s=>document.querySelector(s),stage=$('#stage');
function fit(){const p=innerHeight>innerWidth,W=p?innerHeight:innerWidth,H=p?innerWidth:innerHeight,s=Math.min(W/1672,H/941);
 stage.style.transform=`translate(${innerWidth/2}px,${innerHeight/2}px) ${p?'rotate(90deg) ':''}scale(${s}) translate(-836px,-470.5px)`}
addEventListener('resize',fit);fit();
const fmt=n=>Number(n||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
/* table geometry: homography between the flat betting grid (u,v) and the picture */
const HM=[[83.98160906685258,-37.249256392053034,239.1054539982697],[0.5358011103010782,14.883911579436118,561.3269774487702],[0.0008471063708391758,-0.04680426719324352,1.0]];
const HI=[[0.011930719951664922,0.007553912208688166,-7.092914918585347],[-1.74794647743635e-05,0.024286484962090914,-13.628479761264979],[-1.0924702419447618e-05,0.0011303121641936542,0.368137445231396]];
const mapP=(M,a,b)=>{const x=M[0][0]*a+M[0][1]*b+M[0][2],y=M[1][0]*a+M[1][1]*b+M[1][2],w=M[2][0]*a+M[2][1]*b+M[2][2];return[x/w,y/w]};
const RED=new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]);
const isZero=n=>n===0||n===37;                       /* 37 is the server's code for 00 */
const colOf=n=>isZero(n)?'G':RED.has(n)?'R':'B';
const lab=n=>n===37?'00':String(n);
/* American wheel order (same as the server-side layout), 37 = 00 */
const ORDER=[0,28,9,26,30,11,7,20,32,17,5,22,34,15,3,24,36,13,1,37,27,10,25,29,12,8,19,31,18,6,21,33,16,4,23,35,14,2];
const NP=ORDER.length;
/* spot positions on the picture */
const POS={};
for(let n=1;n<=36;n++){const c=Math.floor((n-1)/3),r=3-((n-1)%3)-1;POS['n'+n]=mapP(HM,c+.5,r+.5)}
POS.n0=[176,603];POS.n37=[90,663];POS.r3=[1305,584];POS.r2=[1331,631];POS.r1=[1358,680];
POS.d1=[343,733];POS.d2=[748,733];POS.d3=[1187,733];
POS.low=[210,788];POS.even=[443,788];POS.red=[660,788];POS.black=[840,788];POS.odd=[1030,788];POS.high=[1237,788];
const SPOT={low:'1–18',high:'19–36',even:'EVEN',odd:'ODD',red:'RED',black:'BLACK',d1:'1st 12',d2:'2nd 12',d3:'3rd 12',r1:'Column 1',r2:'Column 2',r3:'Column 3'};
const spotName=k=>/^n\d+$/.test(k)?'Number '+lab(+k.slice(1)):SPOT[k];
/* spot -> the server's bet (the engine takes exactly one of these per round) */
function toEngine(k){
 if(/^n\d+$/.test(k))return{bet:'number',value:+k.slice(1)};
 if(/^d[123]$/.test(k))return{bet:'dozen',value:+k.slice(1)};
 if(/^r[123]$/.test(k))return{bet:'column',value:+k.slice(1)};
 return{bet:k}}
function hitTest(x,y){
 const[u,v]=mapP(HI,x,y);
 if(u>=0&&u<12&&v>=0&&v<3){const c=Math.floor(u),r=Math.floor(v);return 'n'+(3*c+3-r)}
 if(u>=-2.4&&u<0&&v>=-.1&&v<3.1)return((x-132)*.83-(y-633)*.55)>0?'n0':'n37';   // split along the slanted green cell: upper-right = 0, lower-left = 00
 if(u>=12&&u<14.6&&v>=0&&v<3)return ['r3','r2','r1'][Math.floor(v)];
 if(v>=3&&v<4&&x<1400){return x<530?'d1':x<930?'d2':'d3'}
 if(v>=4&&v<5.2&&x<1420){return x<330?'low':x<572?'even':x<748?'red':x<935?'black':x<1128?'odd':'high'}
 return null}
const DEN=[500,100,50,25,10];
const BOOT=(H&&H.boot)||{};
const MIN=Number(BOOT.min)||1,MAX=Number(BOOT.max)||10000,CHIPS=BOOT.chips||[10,25,50,100,500];
let chipVal=CHIPS.indexOf(25)>=0?25:(CHIPS[0]||10),bets={},order=[],lastBet=null,state='idle',sound=true,balance=0,proof=null;
let history=(BOOT.history||[]).slice(0,5);
let ac;function beep(f,d=.08,t='sine',v=.07){if(!sound)return;try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();const o=ac.createOscillator(),g=ac.createGain();o.type=t;o.frequency.value=f;g.gain.value=v;o.connect(g);g.connect(ac.destination);o.start();g.gain.exponentialRampToValueAtTime(.0001,ac.currentTime+d);o.stop(ac.currentTime+d)}catch(e){}}
const sWin=()=>[523,659,784,1046].forEach((f,i)=>setTimeout(()=>beep(f,.2,'triangle',.1),i*110));
const sLose=()=>[330,262,196].forEach((f,i)=>setTimeout(()=>beep(f,.25,'sawtooth',.05),i*140));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const tot=()=>Object.values(bets).reduce((a,b)=>a+b,0);
const betKey=()=>Object.keys(bets)[0]||null;

/* redraw numbers that were hidden behind the original chips (1, 10, 28) */
(function(){const el=$('#board');[1,4,10,13,28,31].forEach(n=>{const p=POS['n'+n],d=document.createElement('div');d.className='disc '+(RED.has(n)?'r':'b');d.textContent=n;d.style.left=p[0]+'px';d.style.top=p[1]+'px';el.appendChild(d)})})();

function renderChips(){const el=$('#chips');el.innerHTML='';
 for(const k in bets){const t=bets[k],p=POS[k];let d=DEN.find(x=>x<=t)||10;
  const c=document.createElement('div');c.className='chipb c'+d;c.style.left=p[0]+'px';c.style.top=p[1]+'px';c.textContent=t>=1000?(t/1000)+'k':t;el.appendChild(c)}
 $('#total').innerHTML=fmt(tot());btns()}
function btns(){const idle=state==='idle'&&!!H,has=tot()>0,st=tot();
 $('#clear').classList.toggle('off',!(idle&&has));$('#remove').classList.toggle('off',!(idle&&has));
 $('#rebet').classList.toggle('off',!(idle&&lastBet&&!has));
 const can=idle&&has&&st>=MIN&&st<=MAX;
 $('#spin').classList.toggle('off',!can);$('#spin').classList.toggle('pulse',can)}
function addBet(k){if(state!=='idle'||!k||!H)return;
 const cur=betKey();
 if(cur&&cur!==k){ /* one bet per round: the stack moves to the spot just tapped */
  const t=bets[cur];bets={};bets[k]=t;order=order.map(o=>[k,o[1]]);renderChips();beep(560,.07,'triangle');note('One bet per round · moved to '+spotName(k));return}
 const t=tot()+chipVal;
 if(t>MAX){note('Max bet '+fmt(MAX));return}
 if(t>balance){note('Not enough balance');return}
 bets[k]=(bets[k]||0)+chipVal;order.push([k,chipVal]);renderChips();beep(620,.06,'triangle')}
$('#board-hit').addEventListener('click',e=>{
 const x=e.offsetX,y=e.offsetY+555;
 const k=hitTest(x,y);if(!k)return;const rp=document.createElement('div');rp.className='rip';rp.style.left=x+'px';rp.style.top=y+'px';stage.appendChild(rp);setTimeout(()=>rp.remove(),500);addBet(k)});
function pickChip(v){chipVal=v;const ys={10:488,25:561,50:632,100:698,500:764};$('#sel').style.top=(ys[v]-43)+'px'}
document.querySelectorAll('[data-chip]').forEach(e=>{const v=+e.dataset.chip;if(CHIPS.indexOf(v)<0)e.classList.add('dis');
 e.onclick=()=>{if(state!=='idle'||CHIPS.indexOf(v)<0)return;pickChip(v);beep(700,.05)}});
pickChip(chipVal);
$('#clear').onclick=()=>{if(state!=='idle')return;bets={};order=[];renderChips();beep(400,.06)};
$('#remove').onclick=()=>{if(state!=='idle'||!order.length)return;const[k,v]=order.pop();bets[k]-=v;if(bets[k]<=0)delete bets[k];renderChips();beep(500,.05)};
$('#rebet').onclick=()=>{if(state!=='idle'||!lastBet)return;
 if(lastBet.stake>balance){note('Not enough balance');return}
 if(lastBet.stake>MAX){note('Max bet '+fmt(MAX));return}
 bets={};bets[lastBet.k]=lastBet.stake;order=[[lastBet.k,lastBet.stake]];renderChips();beep(650,.08)};
$('#topup').onclick=()=>{if(state!=='idle'||!H)return;try{H.openWallet()}catch(e){}};
function note(t){showMsg(t,'','');setTimeout(hideMsg,1500)}
async function refresh(){try{balance=Number((await H.balance()).balance)||0}catch(e){}$('#bal').textContent=fmt(balance)}
function showMsg(t,sub,cls){const m=$('#msg');m.className=cls||'';m.innerHTML=t+(sub?`<small>${sub}</small>`:'');requestAnimationFrame(()=>m.classList.add('show'))}
function hideMsg(){$('#msg').classList.remove('show')}
function renderHist(fresh){const h=$('#hist');h.innerHTML='';
 history.slice(0,5).forEach((n,i)=>{const e=document.createElement('div');e.className='hrow'+(fresh&&i===0?' new':'');e.style.top=(235+i*54.2-28)+'px';
  const dz=isZero(n)?'#6af06a':n<=12?'#f0d84a':n<=24?'#a58be0':'#5fb8c8',par=isZero(n)?'#6af06a':RED.has(n)?'#ff5a3c':'#d8d8d8';
  e.innerHTML=`<div class="n ${colOf(n).toLowerCase()}">${lab(n)}</div><div class="d" style="left:90px;background:${dz}"></div><div class="d" style="left:130px;background:${par}"></div>`;h.appendChild(e)})}
/* the demo's made-up "Players" counter is not shown: there is no real source for it */
$('#players').textContent='';

/* ---- wheel (drawn in the picture's perspective) ---- */
const wc=$('#wheel'),wx=wc.getContext('2d');
const OC=[1225,427],OR=[266,57],IC=[1225,442],IR=[160,33];
let phi=0,ball={a:0,r:.9,on:false};
const PK=2*Math.PI/NP;
function ptAt(a,k){ // k: 0=inner edge .. 1=outer edge
 const cx=IC[0]+(OC[0]-IC[0])*k,cy=IC[1]+(OC[1]-IC[1])*k,rx=IR[0]+(OR[0]-IR[0])*k,ry=IR[1]+(OR[1]-IR[1])*k;
 return[cx+rx*Math.cos(a),cy+ry*Math.sin(a)]}
function drawWheel(){wx.clearRect(0,0,1672,941);wx.save();
 wx.beginPath();wx.rect(0,0,1672,941);wx.rect(1188,300,70,150);wx.clip('evenodd');
 // base ring
 wx.beginPath();for(let i=0;i<=60;i++){const p=ptAt(i/60*Math.PI*2,1.03);i?wx.lineTo(p[0],p[1]):wx.moveTo(p[0],p[1])}
 wx.closePath();for(let i=60;i>=0;i--){const p=ptAt(i/60*Math.PI*2,-.02);wx.lineTo(p[0],p[1])}
 wx.fillStyle='#2a1204';wx.fill('evenodd');
 for(let i=0;i<NP;i++){const n=ORDER[i],a0=phi+i*PK,a1=a0+PK;
  const q=[ptAt(a0,0),ptAt(a0,1),ptAt(a1,1),ptAt(a1,0)];
  wx.beginPath();wx.moveTo(q[0][0],q[0][1]);wx.lineTo(q[1][0],q[1][1]);
  for(let s=1;s<=4;s++){const p=ptAt(a0+(a1-a0)*s/4,1);wx.lineTo(p[0],p[1])}
  wx.lineTo(q[3][0],q[3][1]);for(let s=3;s>=0;s--){const p=ptAt(a0+(a1-a0)*s/4,0);wx.lineTo(p[0],p[1])}
  wx.closePath();wx.fillStyle=isZero(n)?'#12961f':RED.has(n)?'#c9151c':'#141414';wx.fill();wx.strokeStyle='#e8b84a';wx.lineWidth=1.6;wx.stroke();
  const m=ptAt((a0+a1)/2,.6);wx.fillStyle='#fff';wx.font='bold 11px sans-serif';wx.textAlign='center';wx.textBaseline='middle';wx.fillText(lab(n),m[0],m[1])}
 // rim highlights
 wx.beginPath();for(let i=0;i<=60;i++){const p=ptAt(i/60*Math.PI*2,1.0);i?wx.lineTo(p[0],p[1]):wx.moveTo(p[0],p[1])}wx.strokeStyle='#f2c866';wx.lineWidth=3;wx.stroke();
 wx.beginPath();for(let i=0;i<=60;i++){const p=ptAt(i/60*Math.PI*2,0);i?wx.lineTo(p[0],p[1]):wx.moveTo(p[0],p[1])}wx.strokeStyle='#f2c866';wx.lineWidth=2;wx.stroke();
 wx.restore();
 if(ball.on){const p=ptAt(ball.a,ball.r);wx.save();wx.shadowColor='#fff';wx.shadowBlur=10;wx.beginPath();wx.arc(p[0],p[1]-2,8,0,7);wx.fillStyle='#fff';wx.fill();wx.restore()}}
drawWheel();
const ease=t=>1-Math.pow(1-t,3);
/* replays the pocket the SERVER drew: the wheel and ball are made to land exactly on it */
async function spinWheel(win){
 const idx=ORDER.indexOf(win),T=6200,phi0=phi,W=Math.PI*2*3+.7*2,phiEnd=phi0+W;
 const aWin=idx*PK+PK/2,b0=-1.2,bEndAbs=phiEnd+aWin;
 let B=(b0-bEndAbs)%(Math.PI*2);if(B<0)B+=Math.PI*2;B+=Math.PI*2*6; // ball turns backwards
 ball={a:b0,r:.93,on:true};const t0=performance.now();
 await new Promise(res=>{(function f(now){const t=Math.min(1,(now-t0)/T);
  phi=phi0+W*ease(t);ball.a=b0-B*ease(Math.min(1,t*1.0));
  const drop=Math.max(0,(t-.72)/.28);ball.r=.93-(.93-.6)*ease(drop)+(drop>0&&drop<1?Math.sin(drop*20)*.05*(1-drop):0);
  drawWheel();if(t<1)requestAnimationFrame(f);else res()})(t0)});
 phi=phiEnd;ball.a=phiEnd+aWin;ball.r=.6;drawWheel();
 // keep the ball locked to its pocket while the wheel coasts
 let keep=true;(function k(){if(!keep)return;drawWheel();requestAnimationFrame(k)})();return()=>{keep=false}}

const errText=e=>{const m=String((e&&e.message)||e||'');return /insufficient|balance/i.test(m)?'Not enough balance':/network|failed to fetch/i.test(m)?'Connection problem':m.slice(0,60)||'Something went wrong'};

$('#spin').onclick=async()=>{
 if(state!=='idle'||!tot()||!H)return;
 const k=betKey(),stake=tot();
 if(stake<MIN||stake>MAX){note('Bet '+fmt(MIN)+' – '+fmt(MAX));return}
 if(stake>balance){note('Not enough balance');return}
 state='busy';lastBet={k,stake};btns();hideMsg();$('#wins').innerHTML='';beep(300,.4,'triangle',.05);
 const before=balance;let res=null,stop=null;
 try{
  res=await H.play(Object.assign({stake},toEngine(k)));          // server round: start + action (server RNG, server payout)
  balance=before-stake;$('#bal').textContent=fmt(balance);         // stake is on the table while the wheel runs
  stop=await spinWheel(res.spin);await wait(300);
  const payout=Number(res.payout)||0,win=res.spin;
  proof={commit:res.commit,seed:res.seed};
  history.unshift(win);history=history.slice(0,5);try{H.remember&&H.remember(win)}catch(e){}renderHist(true);
  await refresh();                                                 // real wallet after the payout
  // highlight the winning pocket on the table (+ your own spot when it paid)
  const wz=$('#wins');['n'+win].concat(payout>0&&k!=='n'+win?[k]:[]).forEach(s=>{const p=POS[s],d=document.createElement('div'),num=/^n\d+$/.test(s);d.className='win';d.style.left=p[0]+'px';d.style.top=p[1]+'px';d.style.width=(num?(isZero(win)&&s==='n'+win?76:84):70)+'px';d.style.height=(num?(isZero(win)&&s==='n'+win?54:46):44)+'px';d.style.borderRadius=num?'50%':'14px';wz.appendChild(d)});
  const c=colOf(win),cn={R:'RED',B:'BLACK',G:'GREEN'}[c];
  if(payout>0){showMsg(lab(win)+' '+cn,'You won '+fmt(payout),c);sWin();hap('success');coins(payout>=stake*3?150:70)}else{showMsg(lab(win)+' '+cn,'No win this time',c);sLose();hap('error')}
  await wait(3000);
 }catch(e){
  note(errText(e));await refresh();                                 // nothing was drawn: show the real balance again
 }
 if(stop)stop();hideMsg();$('#wins').innerHTML='';
 if(res){bets={};order=[]}
 state='idle';renderChips()};

function menuHtml(){
 const pr=proof&&proof.commit?`<br><small style="font:600 20px/1.3 monospace;color:#cbb">Last round · commit ${String(proof.commit).slice(0,14)}…${proof.seed?' · server seed '+String(proof.seed).slice(0,14)+'…':''}</small>`:'';
 return `<h2>Roulette</h2>Tap a chip on the right, then tap the table to place it. Tap again to add more.<br>• One bet per round: tapping another spot moves your chips there.<br>• Table odds: a single number 35 to 1 (0 and 00 too), dozens and columns 2 to 1, Red/Black, Odd/Even, 1–18/19–36 1 to 1. The server works out the exact win for your stake.<br>• American wheel (0 and 00): both zeros lose every outside bet.<br>• The server draws the number and pays; the wheel only shows it.<br>• Clear removes all chips, Remove takes back the last chip, Rebet repeats your last bet.<br>• ሰርቨሩ ቁጥሩን ይመርጣል፤ በአንድ ዙር አንድ ውርርድ ብቻ።`+pr}
function openModal(){const busy=state==='busy';
 $('#mbody').innerHTML=menuHtml()+'<br><button onclick="closeModal()">Close</button>'+(H?'<button onclick="goWallet()">Wallet</button><button onclick="goLobby()">Back to lobby</button>':'');
 $('#modal').classList.add('on')}
function closeModal(){$('#modal').classList.remove('on')}
function goWallet(){closeModal();try{H.openWallet()}catch(e){}}
function goLobby(){closeModal();try{H.exit('lobby')}catch(e){}}
$('#modal').onclick=e=>{if(e.target.id==='modal')closeModal()};
/* sparkles + coin shower */
const cv=$('#fx'),cx=cv.getContext('2d');let parts=[];
function spark(x,y,w,h,n,rm=1){for(let i=0;i<n;i++)parts.push({x:x+Math.random()*w,y:y+Math.random()*h,r:(1+Math.random()*3)*rm,t:Math.random()*6,s:.03+Math.random()*.05,k:'sp'})}
spark(930,60,560,250,34);spark(640,0,420,110,14);spark(40,10,350,120,12);
[[568,195],[683,195],[655,290],[580,130]].forEach(p=>spark(p[0]-8,p[1]-8,16,16,2,1.5));
function coins(n){for(let i=0;i<n;i++)parts.push({x:300+Math.random()*1100,y:-20-Math.random()*300,vx:(Math.random()-.5)*2,vy:3+Math.random()*5,r:10+Math.random()*10,t:Math.random()*6,k:'coin'})}
(function loop(){cx.clearRect(0,0,1672,941);
 parts=parts.filter(p=>{if(p.k==='sp'){p.t+=p.s;const a=Math.max(0,Math.sin(p.t));cx.globalAlpha=a;cx.fillStyle='#fff6c0';cx.shadowColor='#ffcf40';cx.shadowBlur=12;
   cx.beginPath();cx.moveTo(p.x,p.y-p.r*3);cx.lineTo(p.x+p.r*.5,p.y);cx.lineTo(p.x,p.y+p.r*3);cx.lineTo(p.x-p.r*.5,p.y);cx.fill();
   cx.beginPath();cx.moveTo(p.x-p.r*3,p.y);cx.lineTo(p.x,p.y+p.r*.5);cx.lineTo(p.x+p.r*3,p.y);cx.lineTo(p.x,p.y-p.r*.5);cx.fill();cx.shadowBlur=0;cx.globalAlpha=1;return true}
  p.x+=p.vx;p.y+=p.vy;p.vy+=.12;p.t+=.2;const w=Math.abs(Math.cos(p.t))*p.r;
  cx.fillStyle='#ffc928';cx.strokeStyle='#a86a00';cx.lineWidth=2;cx.beginPath();cx.ellipse(p.x,p.y,Math.max(2,w),p.r,0,0,7);cx.fill();cx.stroke();return p.y<980});
 requestAnimationFrame(loop)})();
renderHist(false);renderChips();
if(H){refresh()}else{$('#bal').textContent=fmt(0);setTimeout(()=>note('Open Roulette from Tolo Birr'),400)}
try{TG&&TG.ready&&TG.ready();TG&&TG.expand&&TG.expand()}catch(e){}
