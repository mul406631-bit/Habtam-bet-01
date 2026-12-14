/* CHICKEN ROAST - animated full-art stage (design from the Chicken Roast demo: real 3D chicken turning on a spit over the fire).
   The chicken turns, the flame runs along the 5 grill plates (1.5x 2x 3x 5x 10x) and stops on the plate the SERVER picked,
   or the chicken BURNS (no win). REAL BETTING: /api/games/roast/round/start + /action, the server draws the plate (roast_math.py),
   applies the disclosed edge and pays. This file only draws what the server returned: no random result, no local balance,
   no fake jackpot. Loaded after app.js (needs apiFetch, startRealtimeRound, realtimeAction, refreshBalance, lastProfile, goToPage).
   Art: roast_art/. Styles: kdm_roast_stage.css. three.js r128 (cdnjs) is loaded on demand; offline it falls back to a flat rolling chicken. */
(function () {
  "use strict";
  var KEY = "roast", CUR = "ETB", DIR = "roast_art/";
  var ART = { plate: "plate.jpg", bird: "bird.png", mascot: "mascot_cut.png", gold: "title_gold.png" };
  var LADDER = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000];
  var DEF = [{ slot: 0, multiplier: 1.5, chance: 0.176 }, { slot: 1, multiplier: 2, chance: 0.0955 }, { slot: 2, multiplier: 3, chance: 0.055 }, { slot: 3, multiplier: 5, chance: 0.032 }, { slot: 4, multiplier: 10, chance: 0.017 }];
  var B = { min: 1, max: 10000, table: null, loaded: false, busy: false, auto: 0, skip: false, sound: true, bet: 10, shown: 0, lastWin: 0, open: false, last: null };
  var el = {}, cv = null, ctx = null, Q = 1, raf = 0, tt0 = 0, ready = null, threeP = null, tried3 = false;
  var rnd = Math.random;
  var $ = function (s) { return document.getElementById(s); };
  var hap = function (n) { if (typeof haptic === "function") try { haptic(n); } catch (_) {} };
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, B.skip ? 15 : ms); }); };
  var fmt = function (n) { return Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  function xf(m) { m = Number(m); return m >= 100 ? String(Math.round(m)) : m >= 10 ? m.toFixed(1).replace(/\.0$/, "") : String(+m.toFixed(2)); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function walletBalance() { try { return lastProfile && isFinite(lastProfile.balance) ? Number(lastProfile.balance) : 0; } catch (_) { return 0; } }
  function tbl() { return B.table && B.table.length === 5 ? B.table : DEF; }

  /* scene state (same names as the demo so the drawing code is unchanged) */
  var theta = 0, omega = .35, omegaT = .35, settle = null, run = -1, glow = -1, flare = .35, henJ = 0, shake = 0, sparkle = 0, gearA = 0, dim = 0;
  var PX = [562, 706, 840, 982, 1128], PY = 672;
  var ac, last = performance.now(), T0 = last;

  /* ---------------- sound ---------------- */
  function snd(f, d, t, v, f2) {
    if (!B.sound) return; d = d || .1; t = t || "sine"; v = v == null ? .07 : v;
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); var o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime; o.type = t; o.frequency.setValueAtTime(f, n); if (f2) o.frequency.exponentialRampToValueAtTime(f2, n + d); g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.001, n + d); o.connect(g); g.connect(ac.destination); o.start(); o.stop(n + d); } catch (_) {}
  }
  function jingle() { [523, 659, 784, 1047, 1319].forEach(function (f, i) { setTimeout(function () { snd(f, .28, "triangle", .1); }, i * 100); }); }

  /* ---------------- art + three.js ---------------- */
  function loadArt() {
    if (ready) return ready;
    ready = Promise.all(Object.keys(ART).map(function (k) { return new Promise(function (r) { var i = new Image(); i.onload = function () { IM[k] = i; r(); }; i.onerror = function () { r(); }; i.src = DIR + ART[k]; }); }));
    return ready;
  }
  function loadThree() {
    if (window.THREE) return Promise.resolve();
    if (threeP) return threeP;
    threeP = new Promise(function (res) {
      var s = document.createElement("script"); s.src = "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"; s.async = true;
      s.onload = function () { res(); }; s.onerror = function () { threeP = null; res(); }; document.head.appendChild(s); setTimeout(res, 9000);
    });
    return threeP;
  }

  /* ---------------- drawing code (from the demo) ---------------- */
const IM={},P=[],SM=[],EM=[...Array(55)].map(()=>({x:520+rnd()*660,y:330+rnd()*310,v:30+rnd()*60,r:1.5+rnd()*2.5,p:rnd()*6})),STR=[...Array(36)].map(()=>({x:430+rnd()*820,y:20+rnd()*620,p:rnd()*6,s:5+rnd()*8}));
const TC=document.createElement('canvas');TC.width=840;TC.height=320;const tc=TC.getContext('2d'),BC=document.createElement('canvas');BC.width=450;BC.height=280;const bc=BC.getContext('2d');
function flame(x,y,w,h,ph,t){const s=Math.sin(t*7+ph),k=1+.22*s;ctx.beginPath();ctx.moveTo(x-w/2,y);ctx.bezierCurveTo(x-w*.6,y-h*.4,x-w*.1+s*w*.2,y-h*.7,x+s*w*.25,y-h*k);ctx.bezierCurveTo(x+w*.15+s*w*.2,y-h*.6,x+w*.6,y-h*.4,x+w/2,y);ctx.closePath();
 const q=ctx.createLinearGradient(0,y,0,y-h);q.addColorStop(0,'#fff3a0');q.addColorStop(.35,'#ff9a1a');q.addColorStop(1,'#ff2a0000');ctx.fillStyle=q;ctx.fill()}
function burst(x,y,t,n){for(let i=0;i<n;i++){const a=rnd()*6.283,s=2+rnd()*(t=='coin'?10:6);P.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-(t=='coin'?7:t=='smoke'?3:0),t,l:1,r:t=='coin'?9+rnd()*7:t=='smoke'?18+rnd()*16:2+rnd()*4,ph:rnd()*6,c:`hsl(${[48,30,15,55][i%4]},100%,62%)`})}}
const rain=n=>{for(let i=0;i<n;i++)P.push({x:rnd()*1672,y:-20-rnd()*400,vx:(rnd()-.5)*2,vy:3+rnd()*4,t:'coin',l:1,r:9+rnd()*7,ph:rnd()*6})};
function drawFX(dt){for(let i=P.length-1;i>=0;i--){const p=P[i];p.x+=p.vx*dt*60;p.y+=p.vy*dt*60;p.ph+=.2*dt*60;
  if(p.t=='smoke'){p.vy-=.02*dt*60;p.r+=.4*dt*60;p.l-=.012*dt*60}else{p.vy+=(p.t=='sp'?.05:.3)*dt*60;p.l-=(p.t=='sp'?.025:.004)*dt*60}
  if(p.t=='drip'&&p.y>612){burst(p.x,612,'sp',3);P.splice(i,1);continue}
  if(p.l<=0||p.y>960){P.splice(i,1);continue}ctx.globalAlpha=Math.min(1,p.l*2);
  if(p.t=='coin'){ctx.fillStyle='#ffc61f';ctx.strokeStyle='#b36a00';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(p.x,p.y,p.r*Math.abs(Math.cos(p.ph))+.5,p.r,0,0,7);ctx.fill();ctx.stroke()}
  else if(p.t=='smoke'){ctx.globalAlpha=p.l*.35;ctx.fillStyle='#2a2220';ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,7);ctx.fill()}
  else if(p.t=='drip'){ctx.fillStyle='#ffc040';ctx.fillRect(p.x-1.5,p.y-8,3,10)}
  else{ctx.globalCompositeOperation='lighter';ctx.fillStyle=p.c;ctx.beginPath();ctx.arc(p.x,p.y,p.r*p.l,0,7);ctx.fill();ctx.globalCompositeOperation='source-over'}}ctx.globalAlpha=1}
function drawPlate(t){ctx.drawImage(IM.plate,0,0,1672,941);
 ctx.save();ctx.beginPath();ctx.rect(0,0,420,195);ctx.clip();for(let y=0;y<195;y+=5){const a=1.3*(1-y/195);ctx.drawImage(IM.plate,0,y,420,5,Math.sin(t*.9+y*.035)*a,y,420,5)}ctx.restore();
 ctx.save();ctx.beginPath();ctx.rect(520,330,640,300);ctx.clip();const A=1+2.2*flare;for(let y=330;y<630;y+=4)ctx.drawImage(IM.plate,520,y,640,4,520+Math.sin(t*7+y*.05)*A,y,640,4);ctx.restore()}

let rend3,scene3,cam3,pivot3,L1,L2;const GLC=document.createElement('canvas');
function skinTex(){const c=document.createElement('canvas');c.width=1024;c.height=512;const x=c.getContext('2d');let g=x.createLinearGradient(0,0,0,512);g.addColorStop(0,'#c8651e');g.addColorStop(.4,'#ee9e36');g.addColorStop(.7,'#d17a22');g.addColorStop(1,'#9a4414');x.fillStyle=g;x.fillRect(0,0,1024,512);
 const R=n=>Math.random()*n;for(let i=0;i<2600;i++){x.fillStyle=`rgba(${60+R(60)|0},${20+R(25)|0},0,${.05+R(.12)})`;x.beginPath();x.arc(R(1024),R(512),2+R(9),0,7);x.fill()}
 for(let i=0;i<500;i++){x.fillStyle=`rgba(255,215,130,${.04+R(.08)})`;x.beginPath();x.arc(R(1024),R(512),3+R(14),0,7);x.fill()}
 for(let i=0;i<260;i++){x.fillStyle=`rgba(${40+R(40)|0},${70+R(50)|0},20,.65)`;x.save();x.translate(R(1024),R(512));x.rotate(R(6));x.fillRect(-4,-1.2,8,2.4);x.restore()}
 for(let i=0;i<900;i++){x.fillStyle='rgba(90,30,0,.35)';x.beginPath();x.arc(R(1024),R(512),1+R(2.5),0,7);x.fill()}
 const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.anisotropy=4;return t}
function bumpTex(){const c=document.createElement('canvas');c.width=512;c.height=256;const x=c.getContext('2d');x.fillStyle='#808080';x.fillRect(0,0,512,256);for(let i=0;i<5000;i++){const v=90+rnd()*100|0;x.fillStyle=`rgba(${v},${v},${v},.5)`;x.beginPath();x.arc(rnd()*512,rnd()*256,1+rnd()*3,0,7);x.fill()}const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t}
function blob(a,b,c,seg=72,d=.03){const g=new THREE.SphereGeometry(1,seg,seg*.7|0);g.rotateZ(Math.PI/2);const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),n=1+d*(Math.sin(x*3.1+y*2.3)+Math.sin(z*4.7+x*1.9)+.7*Math.sin(y*5.1+z*2.2));p.setXYZ(i,x*a*n,y*b*n,z*c*n)}g.computeVertexNormals();return g}
function taper(g,k){const p=g.attributes.position;for(let i=0;i<p.count;i++){const f=1-k*Math.max(0,p.getX(i)/2.6);p.setY(i,p.getY(i)*f);p.setZ(i,p.getZ(i)*f)}g.computeVertexNormals()}
const lathe=pts=>new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([r,h])=>new THREE.Vector2(r,h))).getPoints(48),32);
function photoSkin(){const sx=130,sy=62,sw=150,sh=84,tile=document.createElement('canvas');tile.width=sw*2;tile.height=sh*2;const t=tile.getContext('2d');t.fillStyle='#c97a22';t.fillRect(0,0,sw*2,sh*2);
 t.drawImage(IM.bird,sx,sy,sw,sh,0,0,sw,sh);[[-1,1,-sw*2,0],[1,-1,0,-sh*2],[-1,-1,-sw*2,-sh*2]].forEach(([fx,fy,ox,oy])=>{t.save();t.scale(fx,fy);t.drawImage(IM.bird,sx,sy,sw,sh,ox,oy,sw,sh);t.restore()});
 const mk=()=>{const c=document.createElement('canvas');c.width=1024;c.height=512;return c},c=mk(),x=c.getContext('2d');x.save();x.scale(1.7,1.7);x.fillStyle=x.createPattern(tile,'repeat');x.fillRect(0,0,1024/1.7,512/1.7);x.restore();
 const R=n=>rnd()*n;for(let i=0;i<900;i++){x.fillStyle=`rgba(${60+R(50)|0},${20+R(20)|0},0,${.06+R(.1)})`;x.beginPath();x.arc(R(1024),R(512),2+R(7),0,7);x.fill()}
 for(let i=0;i<160;i++){x.fillStyle=`rgba(${40+R(40)|0},${70+R(50)|0},20,.6)`;x.save();x.translate(R(1024),R(512));x.rotate(R(6));x.fillRect(-4,-1.2,8,2.4);x.restore()}
 const bc=mk(),b=bc.getContext('2d'),d=x.getImageData(0,0,1024,512),o=b.createImageData(1024,512);for(let i=0;i<d.data.length;i+=4){const l=.3*d.data[i]+.59*d.data[i+1]+.11*d.data[i+2];o.data[i]=o.data[i+1]=o.data[i+2]=l;o.data[i+3]=255}b.putImageData(o,0,0);
 const map=new THREE.CanvasTexture(c);map.encoding=THREE.sRGBEncoding;map.anisotropy=4;return{map,bump:new THREE.CanvasTexture(bc)}}
function init3D(){if(!window.THREE)return;try{
 rend3=new THREE.WebGLRenderer({canvas:GLC,alpha:true,antialias:true});rend3.setClearColor(0,0);rend3.toneMapping=THREE.ACESFilmicToneMapping;rend3.toneMappingExposure=1.1;rend3.outputEncoding=THREE.sRGBEncoding;rend3.shadowMap.enabled=true;rend3.shadowMap.type=THREE.PCFSoftShadowMap;
 scene3=new THREE.Scene();cam3=new THREE.PerspectiveCamera(20,720/400,.1,100);cam3.position.set(0,1.8,14.2);cam3.lookAt(0,0,0);
 const ec=document.createElement('canvas');ec.width=1024;ec.height=512;const e=ec.getContext('2d');let q=e.createLinearGradient(0,0,0,512);q.addColorStop(0,'#2a1208');q.addColorStop(.5,'#8a3a10');q.addColorStop(1,'#ff9a3a');e.fillStyle=q;e.fillRect(0,0,1024,512);e.fillStyle='#fff0c8';e.fillRect(150,60,200,90);e.fillRect(650,100,160,60);e.fillStyle='#ffb050';e.fillRect(0,400,1024,50);
 const et=new THREE.CanvasTexture(ec);et.encoding=THREE.sRGBEncoding;const es=new THREE.Scene();es.add(new THREE.Mesh(new THREE.SphereGeometry(20,48,24),new THREE.MeshBasicMaterial({map:et,side:THREE.BackSide})));scene3.environment=new THREE.PMREMGenerator(rend3).fromScene(es).texture;
 scene3.add(new THREE.AmbientLight(0xffb070,.25));L1=new THREE.PointLight(0xff7a20,3,18);L1.position.set(0,-3.5,2.5);scene3.add(L1);L2=new THREE.PointLight(0xffa040,1.6,16);L2.position.set(-4,.5,3);scene3.add(L2);
 const tl=new THREE.DirectionalLight(0xffe0b0,.9);tl.position.set(1,4,5);tl.castShadow=true;tl.shadow.mapSize.set(1024,1024);Object.assign(tl.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:1,far:20});tl.shadow.bias=-.0005;tl.shadow.normalBias=.03;scene3.add(tl);const rl=new THREE.PointLight(0xff4a10,1.4,16);rl.position.set(4,2,-3);scene3.add(rl);
 const ps=photoSkin(),skin=new THREE.MeshPhysicalMaterial({map:ps.map,bumpMap:ps.bump,bumpScale:2.2,color:0xe6d2c0,roughness:.34,clearcoat:.85,clearcoatRoughness:.25,envMapIntensity:1.15}),dark=skin.clone();dark.color=new THREE.Color(0xb88060);
 const cav=new THREE.MeshStandardMaterial({color:0x2a1206,roughness:.9}),green=new THREE.MeshStandardMaterial({color:0x4a7a2a,roughness:.6}),bone=new THREE.MeshStandardMaterial({color:0xeadfc8,roughness:.55}),twine=new THREE.MeshStandardMaterial({color:0xd8c090,roughness:.85}),steel=new THREE.MeshStandardMaterial({color:0xd0d0d0,metalness:1,roughness:.25,envMapIntensity:1.3});
 pivot3=new THREE.Group();scene3.add(pivot3);
 const add=(g,m,x,y,z,rx=0,ry=0,rz=0,par=pivot3)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.rotation.set(rx,ry,rz);o.castShadow=o.receiveShadow=true;par.add(o);return o};
 const body=blob(2.55,1.4,1.45);taper(body,.28);add(body,skin,0,0,0);
 [-1,1].forEach(s=>{add(blob(1.5,.78,.62),skin,-.1,.62,s*.5,0,s*.06,0);
  const G=new THREE.Group();G.position.set(.8,-.8,s*1.05);G.rotation.set(0,s*.3,-.2);pivot3.add(G);
  add(blob(1.15,.65,.62,40),skin,.35,0,0,0,0,0,G);add(lathe([[.001,0],[.36,.05],[.42,.3],[.36,.7],[.24,1.15],[.17,1.5],[.2,1.62],[.14,1.72],[.001,1.76]]),skin,1.2,0,0,0,0,-Math.PI/2,G);
  add(new THREE.CylinderGeometry(.1,.13,.5,16),bone,3.0,0,0,0,0,-Math.PI/2,G);add(new THREE.SphereGeometry(.16,16,12),bone,3.28,.05,0,0,0,0,G);add(new THREE.SphereGeometry(.15,16,12),bone,3.28,-.1,0,0,0,0,G);
  add(blob(.95,.34,.55),skin,-1.3,.35,s*1.28,0,-s*.2,.1);add(blob(.5,.2,.3,32),dark,-.45,.2,s*1.58,0,-s*.3,0)});
 add(blob(.4,.3,.3),skin,2.5,-.15,0);add(new THREE.CylinderGeometry(.62,.62,.14,32),cav,-2.52,.1,0,0,0,Math.PI/2);add(blob(.5,.5,.55),dark,-2.7,.2,0);
 [[-.9,1.45],[1.1,1.38]].forEach(([x,r])=>{const o=add(new THREE.TorusGeometry(r,.055,10,64),twine,x,0,0,0,Math.PI/2,0);o.scale.set(1,.98,1.03)});
 for(let i=0;i<5;i++){const G=new THREE.Group();G.position.set(-1.5+i*.75,1.38,(rnd()-.5)*.9);G.rotation.set(0,rnd()*6,.4+rnd()*.3);pivot3.add(G);add(new THREE.CylinderGeometry(.012,.015,1.2,6),green,0,.6,0,0,0,0,G);for(let k=0;k<10;k++){const lf=add(new THREE.SphereGeometry(.05,6,4),green,k%2?.05:-.05,.1+k*.11,0,0,0,0,G);lf.scale.set(.3,1.6,.3)}}
 [-2.75,2.75].forEach(x=>add(new THREE.CylinderGeometry(.42,.42,.12,24),steel,x,0,0,0,0,Math.PI/2));
 add(new THREE.CylinderGeometry(.15,.15,8.1,24),steel,0,0,0,0,0,Math.PI/2,scene3);
 fit()}catch(err){console.error(err);rend3=null}}
function render3D(t,th){L1.intensity=2.4+flare*1.6+.6*Math.sin(t*9)+rnd()*.4;L2.intensity=1.4+.5*Math.sin(t*6.3);pivot3.rotation.x=-th;rend3.render(scene3,cam3)}
let sz;function sizzle(on){try{ac=ac||new(window.AudioContext||webkitAudioContext)();if(!sz){const b=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;const s=ac.createBufferSource();s.buffer=b;s.loop=true;const f=ac.createBiquadFilter();f.type='bandpass';f.frequency.value=3200;f.Q.value=.6;const g=ac.createGain();g.gain.value=0;s.connect(f);f.connect(g);g.connect(ac.destination);s.start();sz=g}sz.gain.setTargetAtTime(on&&B.sound?.05:0,ac.currentTime,.2)}catch(e){}}
function loop(now){if(!B.open){raf=0;return}if(!IM.plate||!IM.mascot||!IM.gold){raf=requestAnimationFrame(loop);return}const dt=Math.min(.05,(now-last)/1000);last=now;const t=(now-T0)/1000;ctx.clearRect(0,0,1672,941);
 omega+=(omegaT-omega)*Math.min(1,dt*4);flare+=((B.busy?1:.35)-flare)*Math.min(1,dt*2.5);if(henJ>0)henJ=Math.max(0,henJ-dt);if(sparkle>0)sparkle=Math.max(0,sparkle-dt);shake*=.92;gearA+=omega*dt*.6;
 if(settle!==null){theta+=(settle-theta)*Math.min(1,dt*6);if(Math.abs(settle-theta)<.01){theta=settle;settle=null;theta%=2*Math.PI;omega=0}}else theta+=omega*dt;
 ctx.save();if(shake>.02)ctx.translate((rnd()-.5)*shake*14,(rnd()-.5)*shake*14);
 drawPlate(t);
 // title shine: only on the gold letters (alpha mask), nothing is moved or pasted
 tc.globalCompositeOperation='source-over';tc.clearRect(0,0,840,320);const bx=((t*300)%1700)-420,gr=tc.createLinearGradient(bx,0,bx+130,90);gr.addColorStop(0,'#fff0');gr.addColorStop(.5,'#ffffffcc');gr.addColorStop(1,'#fff0');tc.fillStyle=gr;tc.fillRect(0,0,840,320);tc.globalCompositeOperation='destination-in';tc.drawImage(IM.gold,0,0);ctx.globalCompositeOperation='lighter';ctx.drawImage(TC,420,0);ctx.globalCompositeOperation='source-over';
 ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.55;[[500,150,60,110],[565,105,55,100],[625,70,50,80],[1090,70,50,80],[1150,105,55,100],[1205,150,60,110]].forEach(([x,y,w,h],i)=>flame(x,y,w,h,i*1.7,t));ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 // mascot: alpha cut-out sitting exactly on its own pixels; breathes, cheers on a win, lit by the oven fire
 const pop=henJ>0?Math.abs(Math.sin((1.6-henJ)*6))*.035*Math.min(1,henJ*1.5):0;
 ctx.save();ctx.translate(255,742);ctx.rotate(Math.sin(t*1.5)*.006+(henJ>0?Math.sin(t*11)*.02:0));ctx.scale(1+Math.sin(t*2)*.006+pop*.6,1+Math.sin(t*2)*.012+pop);ctx.drawImage(IM.mascot,-215,-452,430,455);ctx.restore();
 ctx.globalCompositeOperation='lighter';const wl=ctx.createRadialGradient(470,520,10,470,520,300);wl.addColorStop(0,`rgba(255,140,40,${.10+.10*flare+.04*Math.sin(t*9)})`);wl.addColorStop(1,'#ff6a0000');ctx.fillStyle=wl;ctx.fillRect(100,300,420,460);ctx.globalCompositeOperation='source-over';
 // oven fire + spit + chicken
 ctx.globalCompositeOperation='lighter';const g0=ctx.createRadialGradient(855,520,20,855,520,420);g0.addColorStop(0,`rgba(255,140,30,${.25+.3*flare})`);g0.addColorStop(1,'#ff6a0000');ctx.fillStyle=g0;ctx.fillRect(430,300,850,360);
 ctx.globalAlpha=.7;for(let i=0;i<22;i++)flame(510+i*32,632,50,(55+60*Math.abs(Math.sin(i*2.3)))*(.6+.9*flare),i,t);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 if(!rend3){const rg=ctx.createLinearGradient(0,477,0,501);rg.addColorStop(0,'#efefef');rg.addColorStop(.5,'#8d8d8d');rg.addColorStop(1,'#3a3a3a');ctx.fillStyle=rg;ctx.fillRect(560,477,590,24);}
 if(rend3){ctx.fillStyle='rgba(40,12,2,.5)';ctx.beginPath();ctx.ellipse(855,482,270,150,0,0,7);ctx.fill();
  if(omega>6){ctx.globalAlpha=.6;render3D(t,theta);ctx.drawImage(GLC,495,280,720,400);ctx.globalAlpha=.45;render3D(t,theta-omega*.03);ctx.drawImage(GLC,495,280,720,400);ctx.globalAlpha=1}
  else{render3D(t,theta);ctx.drawImage(GLC,495,280,720,400)}
  ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.55;for(let i=0;i<16;i++)flame(560+i*40,640,44,(30+30*Math.abs(Math.sin(i*2.1)))*(.5+flare),i+3,t);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}
 else{const Rr=140,pass=(a,al)=>{bc.globalAlpha=al;for(let yd=-Rr;yd<Rr;yd++){const ys=Math.max(0,Math.min(279,Math.round(140+140*Math.sin(Math.asin(yd/Rr)+a))));bc.drawImage(IM.bird,0,ys,450,1,0,yd+Rr,450,1.2)}bc.globalAlpha=1};
 bc.globalCompositeOperation='source-over';bc.clearRect(0,0,450,280);if(omega>6){pass(theta,.6);pass(theta-omega*.035,.4)}else pass(theta,1);
 bc.globalCompositeOperation='source-atop';const sh=bc.createLinearGradient(0,0,0,280);sh.addColorStop(0,'rgba(30,8,0,.55)');sh.addColorStop(.28,'rgba(30,8,0,0)');sh.addColorStop(.62,'rgba(255,230,160,.12)');sh.addColorStop(.72,'rgba(30,8,0,0)');sh.addColorStop(1,'rgba(30,8,0,.6)');bc.fillStyle=sh;bc.fillRect(0,0,450,280);
 ctx.save();ctx.translate(855,482);ctx.rotate(Math.sin(t*2)*.008);ctx.drawImage(BC,-225,-140);ctx.restore();}
 if(rnd()<(B.busy?.12:.025))P.push({x:760+rnd()*190,y:575,vx:0,vy:1,t:'drip',l:1,r:2,ph:0,c:'#fc4'});
 if(sparkle>0||glow>=0){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=Math.min(1,sparkle);ctx.fillStyle='#fff';ctx.strokeStyle='#fff';for(let i=0;i<10;i++){const a=t*1.6+i*.63,x=855+Math.cos(a*1.3)*180,y=480+Math.sin(a)*90,s=6+4*Math.sin(t*9+i);ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x-s,y);ctx.lineTo(x+s,y);ctx.moveTo(x,y-s);ctx.lineTo(x,y+s);ctx.stroke()}ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}
 // gears
 [[472,487],[1190,487]].forEach(([x,y])=>{ctx.strokeStyle='rgba(25,15,8,.7)';ctx.lineWidth=6;for(let k=0;k<6;k++){const a=gearA+k*Math.PI/3;ctx.beginPath();ctx.moveTo(x+Math.cos(a)*18,y+Math.sin(a)*18);ctx.lineTo(x+Math.cos(a)*44,y+Math.sin(a)*44);ctx.stroke()}});
 // smoke
 if(rnd()<(B.busy?.3:.08)){SM.push({x:760+rnd()*190,y:380,r:14,l:1})}
 for(let i=SM.length-1;i>=0;i--){const s=SM[i];s.y-=30*dt;s.r+=14*dt;s.l-=.35*dt;if(s.l<=0){SM.splice(i,1);continue}ctx.globalAlpha=s.l*.16;ctx.fillStyle='#ddd';ctx.beginPath();ctx.arc(s.x+Math.sin(t+s.y*.02)*10,s.y,s.r,0,7);ctx.fill()}ctx.globalAlpha=1;
 // multiplier plates highlight
 ctx.globalCompositeOperation='lighter';
 for(let i=0;i<5;i++){const on=B.busy&&settle===null&&omegaT>0?run==i:(glow==i);if(!on&&!(glow==i))continue;const p=.6+.4*Math.sin(t*10),big=glow==i;ctx.fillStyle=`rgba(255,${big?220:190},70,${(big?.35:.45)*p+.15})`;ctx.beginPath();ctx.roundRect(PX[i]-66,PY-42,132,84,14);ctx.fill();if(big){const q=ctx.createRadialGradient(PX[i],PY,10,PX[i],PY,150);q.addColorStop(0,'#ffe27a99');q.addColorStop(1,'#ff9a0000');ctx.fillStyle=q;ctx.fillRect(PX[i]-160,PY-160,320,320)}}
 if(run>=0&&B.busy&&glow<0){ctx.fillStyle=`rgba(255,200,60,${.4+.3*Math.sin(t*14)})`;ctx.beginPath();ctx.roundRect(PX[run]-66,PY-42,132,84,14);ctx.fill()}
 // embers + stars
 ctx.fillStyle='#ffb040';EM.forEach(e=>{e.y-=e.v*dt*(.6+flare);e.x+=Math.sin(t*2+e.p)*.5;if(e.y<300){e.y=640;e.x=520+rnd()*660}ctx.globalAlpha=.5+.5*Math.sin(t*6+e.p);ctx.beginPath();ctx.arc(e.x,e.y,e.r,0,7);ctx.fill()});
 ctx.strokeStyle='#fff';STR.forEach(s=>{const a=Math.max(0,Math.sin(t*2.2+s.p));if(a<.05)return;ctx.globalAlpha=a*.8;ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(s.x-s.s,s.y);ctx.lineTo(s.x+s.s,s.y);ctx.moveTo(s.x,s.y-s.s);ctx.lineTo(s.x,s.y+s.s);ctx.stroke()});ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 if(dim>0){dim=Math.max(0,dim-dt*.5);ctx.fillStyle=`rgba(20,8,0,${dim*.35})`;ctx.fillRect(420,300,860,380)}
 drawFX(dt);ctx.restore();raf=requestAnimationFrame(loop)}

  /* ---------------- DOM ---------------- */
  function build() {
    if ($("rx")) return;
    var d = document.createElement("div"); d.id = "rx";
    d.innerHTML = '<div id="rx-blur"></div><div id="rx-stage"><canvas id="rx-c"></canvas>' +
      '<button type="button" id="rx-back" aria-label="Back">‹</button>' +
      '<div id="rx-prof"><i class="cn">$</i><b id="rx-bal" title="' + CUR + '">0.00</b><button type="button" id="rx-topup" aria-label="Deposit">+</button></div>' +
      '<button type="button" id="rx-menu" aria-label="Menu">☰</button>' +
      '<button type="button" class="jv" id="rx-j1" style="left:1290px;top:120px;width:345px;height:70px;font-size:48px"></button>' +
      '<button type="button" class="jv" id="rx-j2" style="left:1312px;top:242px;width:325px;height:50px;font-size:36px"></button>' +
      '<button type="button" class="jv" id="rx-j3" style="left:1322px;top:344px;width:312px;height:50px;font-size:36px"></button>' +
      '<button type="button" class="jv" id="rx-j4" style="left:1328px;top:448px;width:302px;height:48px;font-size:34px"></button>' +
      '<div id="rx-bet"><h4>Bet Amount</h4><div><button type="button" id="rx-minus" class="rb" aria-label="minus">−</button><button type="button" id="rx-bv">0.00</button><button type="button" id="rx-plus" class="rb" aria-label="plus">+</button></div></div>' +
      '<button type="button" id="rx-spin"><i>↻</i><span>SPIN</span></button>' +
      '<button type="button" id="rx-auto" class="pb"><i>↻</i><span>Auto<br>Spin</span></button>' +
      '<button type="button" id="rx-max" class="pb"><i>🪙</i><span>Max<br>Bet</span></button>' +
      '<div id="rx-winbox"><h4>Win</h4><b id="rx-lw">0.00</b></div>' +
      '<div id="rx-winpop"><small>WIN</small><b id="rx-wv">0.00</b></div>' +
      '<div id="rx-msg"></div>' +
      '<div id="rx-modal"></div><div id="rx-toast"></div></div>';
    document.body.appendChild(d);
    ["blur", "stage", "c", "back", "bal", "prof", "topup", "menu", "bv", "minus", "plus", "auto", "max", "spin", "winbox", "lw", "winpop", "wv", "msg", "modal", "toast"].forEach(function (k) { el[k] = $("rx-" + k); });
    el.root = d; cv = el.c; ctx = cv.getContext("2d");
    el.back.onclick = function () { leave(); };
    el.spin.onclick = function () { if (B.busy) { B.skip = true; } else spin(); };
    el.max.onclick = function () { if (B.busy) return; var m = Math.min(B.max, Math.floor(walletBalance() * 100) / 100); setBet(m >= B.min ? m : B.min); };
    el.minus.onclick = function () { step(-1); }; el.plus.onclick = function () { step(1); };
    el.bv.onclick = betPicker;
    el.auto.onclick = function () { if (B.auto > 0) { B.auto = 0; paint(); toast("Auto Spin stopped"); } else if (!B.busy) { B.auto = 10; paint(); spin(); } snd(600, .06, "square", .04); };
    el.topup.onclick = function () { leave("wallet"); };
    el.menu.onclick = menu;
    [1, 2, 3, 4].forEach(function (n) { $("rx-j" + n).onclick = showPaytable; });
    el.modal.onclick = function (e) {
      var t = e.target; if (t === el.modal || (t.classList && t.classList.contains("x"))) { el.modal.classList.remove("show"); return; }
      var b = t.closest ? t.closest("[data-act],[data-bet]") : null; if (!b) return;
      if (b.dataset.bet) { setBet(+b.dataset.bet); el.modal.classList.remove("show"); return; }
      var a = b.dataset.act;
      if (a === "pt") showPaytable(); else if (a === "how") howTo(); else if (a === "rank") leave("leaderboard"); else if (a === "dep") leave("wallet");
      else if (a === "snd") { B.sound = !B.sound; b.textContent = soundLabel(); if (!B.sound) sizzle(false); toast(B.sound ? "Sound ON" : "Sound OFF"); }
    };
    window.addEventListener("resize", fit);
    new MutationObserver(function () { var pg = $("page-" + KEY); if (B.open && pg && !pg.classList.contains("active")) close(); }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["class"] });
  }
  function soundLabel() { return (B.sound ? "🔊" : "🔇") + " Sound: " + (B.sound ? "ON" : "OFF"); }
  function toast(t, bad) { el.toast.textContent = t; el.toast.classList.toggle("bad", !!bad); el.toast.classList.add("show"); clearTimeout(tt0); tt0 = setTimeout(function () { el.toast.classList.remove("show"); }, 2200); }
  function flash(big, small) { el.msg.innerHTML = esc(big) + (small ? "<small>" + esc(small) + "</small>" : ""); el.msg.classList.remove("show"); void el.msg.offsetWidth; el.msg.classList.add("show"); }
  function modal(h) { el.modal.innerHTML = '<div class="box">' + h + '<button type="button" class="x">OK</button></div>'; el.modal.classList.add("show"); }
  function fit() {
    if (!el.stage) return; var vw = innerWidth, vh = innerHeight, por = vh > vw * 1.15, k = por ? Math.min(vh / 1672, vw / 941) : Math.min(vw / 1672, vh / 941);
    el.stage.style.transform = "rotate(" + (por ? 90 : 0) + "deg) scale(" + k + ")";
    Q = Math.min(2, k * (devicePixelRatio || 1)); cv.width = Math.round(1672 * Q); cv.height = Math.round(941 * Q); ctx.setTransform(Q, 0, 0, Q, 0, 0);
    if (rend3) { rend3.setPixelRatio(Q); rend3.setSize(720, 400, false); }
  }
  function setShown(v, tween) {
    var a = B.shown, b = Number(v) || 0; B.shown = b; var t0 = performance.now(), ms = tween ? 700 : 0;
    (function s(t) { var k = ms ? Math.min(1, (t - t0) / ms) : 1; var txt = fmt(a + (b - a) * k); el.bal.textContent = txt; el.bal.style.fontSize = txt.length > 12 ? "22px" : txt.length > 10 ? "26px" : txt.length > 8 ? "30px" : "34px"; if (k < 1) requestAnimationFrame(s); })(t0);
  }
  var wShown = 0;
  function setWin(v, tween) {
    var a = wShown, b = Number(v) || 0; wShown = b; var t0 = performance.now(), ms = tween ? 700 : 0;
    (function s(t) { var k = ms ? Math.min(1, (t - t0) / ms) : 1; el.lw.textContent = fmt(a + (b - a) * k) + " Br"; if (k < 1) requestAnimationFrame(s); })(t0);
  }

  /* ---------------- bet ---------------- */
  function clampBet(v) { v = Math.round(Number(v) * 100) / 100; if (!(v >= B.min)) v = B.min; if (v > B.max) v = B.max; return v; }
  function setBet(v) { if (B.busy) return; B.bet = clampBet(v); paint(); snd(400 + Math.min(B.bet, 100) * 3, .06, "square", .04); hap("light"); }
  function step(dir) {
    if (B.busy) return; var v = B.bet, n;
    if (dir > 0) { n = LADDER.filter(function (x) { return x > v + 1e-9; })[0]; if (n == null) n = B.max; }
    else { var lo = LADDER.filter(function (x) { return x < v - 1e-9; }); n = lo.length ? lo[lo.length - 1] : B.min; }
    setBet(n);
  }
  function betPicker() {
    if (B.busy) return;
    var ch = LADDER.filter(function (x) { return x >= B.min && x <= B.max; }).map(function (x) { return '<button type="button" class="bp' + (Math.abs(x - B.bet) < 1e-9 ? " on" : "") + '" data-bet="' + x + '">' + x + "</button>"; }).join("");
    modal("<h2>Bet Amount</h2><p>" + B.min + " – " + B.max + " " + CUR + '</p><div class="bps">' + ch + "</div>");
  }

  /* ---------------- panels / menu ---------------- */
  function paintPrizes() {   // the four signs show the REAL pays (server table, edge applied) of the 10x / 5x / 3x / 2x plates at the current bet
    var t = tbl(), idx = [4, 3, 2, 1];
    idx.forEach(function (s, i) { var b = $("rx-j" + (i + 1)); if (b) b.textContent = fmt(B.bet * Number(t[s].multiplier)) + " Br"; });
  }
  function paint() {
    el.bv.textContent = fmt(B.bet); el.minus.disabled = el.plus.disabled = el.max.disabled = el.bv.disabled = B.busy;
    var a = el.auto; a.querySelector("span").innerHTML = B.auto > 0 ? "Stop<br>(" + B.auto + ")" : "Auto<br>Spin"; a.classList.toggle("on", B.auto > 0); a.disabled = B.busy && B.auto === 0;
    el.spin.classList.toggle("busy", B.busy); el.spin.classList.toggle("skip", B.busy && !B.skip);
    el.spin.querySelector("span").textContent = B.busy ? (B.skip ? "..." : "SKIP ›") : "SPIN"; el.spin.querySelector("i").style.display = B.busy ? "none" : "";
    paintPrizes();
  }
  function winnersHtml(w) {
    return w.length ? w.map(function (x) { return '<li><span class="av">' + esc(x.icon || "🏆") + "</span><b>" + esc(x.name || "Player") + "</b><em>" + fmt(x.amount) + "</em></li>"; }).join("") : '<li class="empty">No big wins yet — be the first! 🍀</li>';
  }
  function menu() {
    modal('<h2>🐔 Chicken Roast</h2><div class="mn"><button type="button" data-act="pt">📖 Paytable</button><button type="button" data-act="how">❓ How to play</button><button type="button" data-act="rank">🏆 Ranking</button><button type="button" data-act="dep">➕ Deposit</button><button type="button" data-act="snd">' + soundLabel() + '</button></div><h3>👑 Recent Winners</h3><ul id="rx-wl"><li class="empty">…</li></ul>');
    if (typeof apiFetch !== "function") return;
    apiFetch("/wins/recent").then(function (d) { var u = $("rx-wl"); if (u) u.innerHTML = winnersHtml((d && d.wins || []).slice(0, 5)); }).catch(function () { var u = $("rx-wl"); if (u) u.innerHTML = winnersHtml([]); });
  }
  function howTo() { modal("<h2>❓ How to play</h2><p>Choose your bet and press <b>SPIN</b>. The chicken turns on the spit and the flame runs along the grill.</p><p>🔥 It stops on <b>1.5x · 2x · 3x · 5x · 10x</b> of your bet — or the chicken <b>burns</b> and the round pays nothing.</p><p>Everything is decided and paid by the server (provably fair seed shown in the paytable).</p>"); }
  function showPaytable() {
    var t = tbl(), sum = 0;
    var rows = t.slice().reverse().map(function (x) { sum += Number(x.chance || 0); return "<div><span>🍗 ×" + xf(x.multiplier) + "<small>" + (Number(x.chance) * 100).toFixed(2).replace(/\.?0+$/, "") + "% · pays " + fmt(B.bet * Number(x.multiplier)) + " Br</small></span></div>"; }).join("");
    var burnt = "<div><span>💨 BURNT<small>" + ((1 - sum) * 100).toFixed(2).replace(/\.?0+$/, "") + "% · no win</small></span></div>";
    var last = B.last ? '<p class="proof">Last round ' + esc(B.last.code) + " · " + esc(B.last.proof) + "</p>" : "";
    modal("<h2>📖 Paytable</h2><p>Values are multiples of your total bet, house edge already applied.</p>" + '<div class="pt">' + rows + burnt + "</div>" + last);
  }
  function load() {
    if (B.loaded) return Promise.resolve();
    return apiFetch("/games/" + KEY + "/settings").then(function (s) {
      B.min = Number(s.min_stake) || 1; B.max = Number(s.max_stake) || 10000;
      if (s.roast_table && s.roast_table.length === 5 && s.roast_table[0].slot != null) B.table = s.roast_table;
      B.loaded = true;
    }).catch(function () { B.loaded = true; });
  }

  /* ---------------- open / close ---------------- */
  function open() {
    build(); B.open = true; el.root.classList.add("on"); document.documentElement.style.overflow = "hidden";
    B.bet = clampBet(B.bet); fit(); last = performance.now(); T0 = last; if (!raf) raf = requestAnimationFrame(loop);
    loadArt().then(function () { if (!B.open) return; el.blur.style.backgroundImage = "url(" + DIR + ART.plate + ")"; return loadThree(); }).then(function () {
      if (!B.open || rend3 || tried3 || !window.THREE) return; tried3 = true; init3D();
    });
    setShown(walletBalance(), false); setWin(B.lastWin, false); paint();
    try { if (typeof refreshBalance === "function") refreshBalance().then(function () { if (!B.busy) setShown(walletBalance(), true); }).catch(function () {}); } catch (_) {}
  }
  function close() {
    if (!B.open) return; B.open = false; B.auto = 0; B.skip = true; B.busy = false; sizzle(false);
    el.root.classList.remove("on"); el.modal.classList.remove("show"); document.documentElement.style.overflow = "";
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
  }
  function leave(page) { var p = typeof page === "string" ? page : "lobby"; close(); try { goToPage(p); } catch (_) {} }

  window.setupRoast = async function () {
    var root = document.getElementById(KEY + "-controls");
    ["-scene", "-play", "-result", "-road", "-board"].forEach(function (s) { var e = document.getElementById(KEY + s); if (e) e.style.display = "none"; });
    if (root) root.innerHTML = "";
    B.skip = false; open();
    await Promise.all([load(), loadArt()]); if (!B.open) return;
    B.bet = clampBet(B.bet); paint();
  };

  /* ---------------- one real round ---------------- */
  function say(t, bad) { toast(t, bad); }
  function showWin(v) { el.wv.innerHTML = fmt(v) + '<span class="cur">' + CUR + "</span>"; var p = el.winpop; p.classList.remove("show"); void p.offsetWidth; p.classList.add("show"); }
  async function spin() {
    if (B.busy || !B.open) return;
    var stake = B.bet;
    if (!(stake > 0)) { B.auto = 0; say("Enter a valid bet", true); paint(); return; }
    if (stake < B.min || stake > B.max) { B.auto = 0; say("Bet must be " + B.min + " – " + B.max + " " + CUR, true); paint(); return; }
    B.busy = true; B.skip = false; glow = -1; dim = 0; settle = null; el.winpop.className = ""; el.msg.classList.remove("show"); setWin(0, false); paint();
    var before = walletBalance(), rr = null, o = null, err = null, done = false;
    var srv = (async function () {      // the chicken is already turning while the server plays the round
      var r0 = await startRealtimeRound(KEY, { stake: stake });
      setShown(before - stake, true); B.last = { code: r0.round_code || "", proof: "COMMIT " + String(r0.seed_commit || r0.commitment || "").slice(0, 16) + "…" };
      rr = await realtimeAction(KEY, "play"); o = rr.outcome || {};
      if (typeof o.slot !== "number") throw new Error("bad server result");
    })();
    srv.then(function () { done = true; }, function (e) { err = e; done = true; });
    snd(250, .5, "sawtooth", .06, 900); sizzle(true); hap("medium"); omegaT = 18; flare = 1;
    var t0 = Date.now(), i = 0;
    while (!(done && Date.now() - t0 >= 900)) { run = i % 5; i++; omegaT = 18; snd(500 + run * 90, .07, "triangle", .06); hap("light"); await sleep(70); if (!B.open) return; }
    if (err) {
      omegaT = .35; run = -1; sizzle(false); B.auto = 0; B.busy = false; B.skip = false; say(String((err && err.message) || err), true); hap("error");
      try { await refreshBalance(); } catch (_) {} setShown(walletBalance(), true); paint(); return;
    }
    var target = o.slot >= 0 ? o.slot : (rnd() * 5 | 0), M = 10 + ((((target - run - 10) % 5) + 5) % 5);
    for (var k = 1; k <= M; k++) { run = (run + 1) % 5; omegaT = 3 + 15 * (1 - k / M); snd(500 + run * 90, .07, "triangle", .06); hap("light"); await sleep(70 + k * k * .9); if (!B.open) return; }
    omegaT = 0; settle = Math.ceil(theta / (2 * Math.PI)) * 2 * Math.PI; sizzle(false); await sleep(700);
    var pay = Number(rr.payout || 0), mult = stake > 0 ? pay / stake : 0;
    B.lastWin = pay; setWin(pay, true);
    if (o.slot >= 0 && pay > 0) {
      glow = o.slot; showWin(pay); flash(xf(mult) + "x", "WIN " + fmt(pay) + " " + CUR);
      burst(PX[o.slot], PY, "coin", 34); burst(PX[o.slot], PY, "sp", 40); rain(o.slot >= 3 ? 50 : 18); jingle(); hap("success"); henJ = 1.6; sparkle = 2.4; if (o.slot >= 3) shake = 1;
    } else {
      run = -1; dim = 1; burst(855, 430, "smoke", 14); snd(180, .5, "sawtooth", .08, 60); flash("BURNT!", "Try again"); hap("error");
    }
    if (rr.server_seed) B.last.proof = "SERVER SEED " + String(rr.server_seed).slice(0, 16) + "…";
    try { await refreshBalance(); setShown(walletBalance(), true); } catch (_) { setShown(before - stake + pay, true); }
    await sleep(2300);
    run = -1; omegaT = .35; B.busy = false; B.skip = false; if (B.auto > 0) B.auto--; paint();
    if (B.auto > 0 && B.open) setTimeout(function () { if (B.auto > 0 && !B.busy && B.open) spin(); }, 500);
  }
})();
