// All sound is made in code with WebAudio, so there are no audio files to download:
// the rifle and the echo it throws off the buildings, its reload, the voices and feet of the
// dead, blows, the noise of a city at war and the music, which grows with each wave.
// Browsers allow sound only after a first touch.
// createSound() never decides anything; it only plays what has happened.
function createSound(options={}){
  const keep=(k,v)=>{try{localStorage.setItem(k,v?'1':'0');}catch(e){}};
  const saved=(k,d)=>{try{const v=localStorage.getItem(k);return v===null?d:v==='1';}catch(e){return d;}};
  const on={sfx:saved('us-sfx',true),music:saved('us-music',true)};
  const LEVEL={master:.8,guns:.8,voices:.64,world:.42,music:.36};
  const RATE=32000,TAU=Math.PI*2;
  const rnd=(a=0,b=1)=>a+Math.random()*(b-a),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const pick=list=>list[Math.floor(Math.random()*list.length)];
  let ctx=null,bus=null,behind,verb,ready=false;
  const kit={},jobs=[];

  // ---------- making the samples ----------
  const noise=()=>Math.random()*2-1;
  // a two-pole filter: type 'lp', 'hp' or 'bp'
  function filter(type,f,q=.707){
    let b0,b1,b2,a1,a2,x1=0,x2=0,y1=0,y2=0;
    const run=x=>{const y=b0*x+b1*x1+b2*x2-a1*y1-a2*y2;x2=x1;x1=x;y2=y1;y1=y;return y;};
    run.set=(fr,Q=q)=>{const w=TAU*clamp(fr,20,RATE*.45)/RATE,c=Math.cos(w),s=Math.sin(w),al=s/(2*Q),a0=1+al;
      if(type==='lp'){b0=(1-c)/2;b1=1-c;b2=b0;}else if(type==='hp'){b0=(1+c)/2;b1=-(1+c);b2=b0;}else{b0=al;b1=0;b2=-al;}
      b0/=a0;b1/=a0;b2/=a0;a1=-2*c/a0;a2=(1-al)/a0;};
    run.set(f);return run;
  }
  const decay=(t,tau)=>t<0?0:Math.exp(-t/tau);
  function render(seconds,fill,{peak=.9,fade=.012,head=.0008}={}){
    const d=new Float32Array(Math.ceil(seconds*RATE));fill(d);
    let max=0,mean=0;for(const v of d)mean+=v;mean/=d.length;
    for(let i=0;i<d.length;i++){d[i]-=mean;max=Math.max(max,Math.abs(d[i]));}
    const a=head*RATE,z=fade*RATE;
    for(let i=0;i<d.length;i++)d[i]*=peak/(max||1)*Math.min(1,i/a,(d.length-1-i)/z);
    return buffer(d);
  }
  // samples can be made before the player touches anything, where the browser allows it
  function buffer(d){
    let b;try{b=new AudioBuffer({numberOfChannels:1,length:d.length,sampleRate:RATE});}catch(e){b=ctx.createBuffer(1,d.length,RATE);}
    b.getChannelData(0).set(d);return b;
  }
  const each=(d,fn)=>{for(let i=0;i<d.length;i++)d[i]+=fn(i/RATE,i);};
  // one sound for each ear
  function pair(left,right){
    let b;try{b=new AudioBuffer({numberOfChannels:2,length:left.length,sampleRate:RATE});}catch(e){b=ctx.createBuffer(2,left.length,RATE);}
    b.getChannelData(0).set(left);b.getChannelData(1).set(right.subarray(0,left.length));return b;
  }

  // ----- the rifle -----
  // the first walls throw the first moment of it back
  const slap=(d,walls)=>{const first=d.slice(0,Math.round(.05*RATE));
    for(const [at,amp,f] of walls){const lp=filter('lp',f),o=Math.round(at*RATE);for(let i=0;i<first.length+300&&o+i<d.length;i++)d[o+i]+=lp(first[i]||0)*amp;}};
  // the shot itself: a push of air, the crack, the bark of the barrel and the blow in the chest
  const gunshot=()=>render(.5,d=>{
    const hp=filter('hp',1700),lp=filter('lp',9000),bark=filter('bp',rnd(620,860),1),low=filter('lp',170);
    let ph=0;const f=rnd(50,60);
    each(d,(t,i)=>{
      if(!(i&15))lp.set(650+10500*decay(t,.012));
      const push=t<.0022?Math.sin(t/.0022*TAU)*2.4:0;
      const crack=hp(noise())*(decay(t,.0035)*2.7+decay(t,.03)*.35);
      const blast=lp(noise())*(decay(t,.016)*2.1+decay(t,.08)*.55);
      const barrel=bark(noise())*decay(t-.001,.05)*4.2*Math.min(1,t/.001);
      ph+=TAU*(f+190*decay(t,.019))/RATE;
      const thump=Math.sin(ph)*decay(t,.07)*.72*Math.min(1,t/.002);
      const gut=low(noise())*decay(t,.085)*1.05;
      return Math.tanh((push+crack+blast+barrel+thump+gut)*1.25);
    });
    slap(d,[[rnd(.029,.034),.2,2600],[rnd(.055,.064),.13,1700],[rnd(.092,.105),.1,1100]]);
  },{peak:.96,head:.0002,fade:.05});
  // ...and what the street does with it: it rolls away between the buildings
  const gunTail=()=>{const walls=[[rnd(.1,.13),.9],[rnd(.2,.27),.6],[rnd(.39,.5),.38],[rnd(.68,.84),.2]];
    const side=lean=>{const d=new Float32Array(Math.ceil(1.8*RATE)),lp=filter('lp',2000),deep=filter('lp',240);
      each(d,(t,i)=>{if(!(i&63))lp.set(260+2300*decay(t,.3));
        let e=decay(t-.02,.4)*.34*Math.min(1,t/.045);
        for(const [at,a] of walls){const u=t-at-lean;if(u>0)e+=a*Math.min(1,u/.007)*decay(u,.058);}
        return (lp(noise())*e+deep(noise())*decay(t-.03,.5)*.5*Math.min(1,t/.08))*Math.min(1,t/.012,(1.8-t)/.4);});
      return d;};
    const l=side(0),r=side(rnd(.008,.019));let max=0;for(const d of [l,r])for(const v of d)max=Math.max(max,Math.abs(v));
    for(const d of [l,r])for(let i=0;i<d.length;i++)d[i]*=.62/(max||1);
    return pair(l,r);};
  // rifles far away across the city
  const farShot=()=>render(.9,d=>{const lp=filter('lp',rnd(480,700)),lp2=filter('lp',300),back=rnd(.17,.3);
    each(d,t=>lp(noise())*(decay(t,.045)+decay(t-back,.06)*.35)+lp2(noise())*decay(t-.02,.24)*.6);},{peak:.8,head:.006,fade:.2});
  // the working parts, heard just after the shot
  const action=()=>render(.1,d=>{knock(d,0,2300,4,.004,.9,rnd(2900,3300));knock(d,.017,rnd(800,1000),2,.012,.8);},{peak:.8});
  // metal on metal: noise through a sharp filter, and the ring of the part
  const knock=(d,at,f,q,tau,amp,ring=0)=>{const bp=filter('bp',f,q),end=Math.min(d.length,Math.ceil((at+Math.min(.25,tau*12))*RATE));
    for(let i=Math.max(0,Math.ceil(at*RATE));i<end;i++){const u=i/RATE-at;d[i]+=bp(noise())*decay(u,tau)*amp*3+(ring?Math.sin(TAU*ring*u)*decay(u,tau*2.4)*amp*.35:0);}};
  const MECH={
    magOut:()=>render(.34,d=>{knock(d,0,2600,4,.006,1,3150);knock(d,.045,900,2,.02,.7);knock(d,.17,500,1.4,.03,.45);}),
    magIn:()=>render(.28,d=>{knock(d,0,1300,2,.012,.6);knock(d,.052,2100,5,.007,1,2400);knock(d,.058,420,1.3,.03,1);}),
    boltBack:()=>render(.22,d=>{const bp=filter('bp',1700,1.6);each(d,t=>bp(noise())*(t<.09?Math.sin(t/.09*Math.PI):0)*.7);knock(d,.088,3000,5,.006,1,3700);}),
    boltForward:()=>render(.22,d=>{knock(d,0,2400,4,.006,1,2900);knock(d,.012,750,1.6,.026,1.1);}),
    dry:()=>render(.08,d=>{knock(d,0,3200,6,.004,1,4100);})};
  const casing=()=>render(.34,d=>{const f=rnd(4100,5300);
    for(const [at,a] of [[0,1],[rnd(.09,.13),.55],[rnd(.17,.22),.28]])each(d,t=>(Math.sin(TAU*f*(t-at))+.6*Math.sin(TAU*f*1.47*(t-at)))*decay(t-at,.018)*a);},{peak:.7});

  // ----- hits -----
  const flesh=()=>render(.26,d=>{const lp=filter('lp',rnd(750,1100)),wet=filter('bp',rnd(520,820),2.2);let ph=0;const f=rnd(34,60);
    each(d,t=>{ph+=TAU*(75+110*decay(t,.018))/RATE;
      return lp(noise())*decay(t,.026)*1.4+Math.sin(ph)*decay(t,.045)*.9+wet(noise())*decay(t-.008,.058)*(1.1+Math.sin(TAU*f*t))*1.3;});});
  const skull=()=>render(.32,d=>{for(let k=0;k<6;k++)knock(d,k?rnd(0,.06):0,rnd(900,3200),2.5,rnd(.004,.012),rnd(.5,1));
    const wet=filter('bp',600,1.8);let ph=0;each(d,t=>{ph+=TAU*(60+90*decay(t,.03))/RATE;return wet(noise())*decay(t-.02,.07)*2.2+Math.sin(ph)*decay(t,.07);});});
  const tick=(a,b)=>render(.07,d=>each(d,t=>Math.sin(TAU*a*t)*decay(t,.01)+(b?Math.sin(TAU*b*t)*decay(t-.018,.014):0)),{peak:.6});

  // ----- voices -----
  // where the throat rings for each shape of the mouth
  const VOWEL={o:[430,820,2500,3300],a:[720,1180,2550,3400],u:[320,680,2250,3200],e:[560,1750,2500,3500],ae:[830,1550,2700,3600],er:[490,1300,1700,3100]};
  const WIDTH=[110,150,240,330];
  // the value part of the way along a list
  const along=(l,u)=>{const x=clamp(u,0,.999)*(l.length-1),i=Math.floor(x);return l[i]+(l[Math.min(l.length-1,i+1)]-l[i])*(x-i);};
  // A dead throat: uneven strokes of the vocal folds, which now and then break into two voices,
  // a second deeper buzz, breath, wetness, and four resonances that move as the mouth does.
  function voice({dur,pitch,vowels,rough=26,depth=.55,breath=.3,sub=.35,drive=2.2,attack=.08,release=.3,wet=0,size=1,jitter=.05,chest=.4}){
    return render(dur,d=>{
      const F=[0,1,2,3].map(()=>filter('bp',500,5)),air=filter('bp',1900*size,.7),low=filter('lp',250*size),thin=filter('hp',58),soft=filter('lp',5600);
      const shapes=[0,1,2,3].map(k=>vowels.map(v=>VOWEL[v][k]));
      let ph=0,ph2=Math.random(),len=1,amp=1,odd=false,broken=false,drift=0,wob=0,rp=rnd(0,6);
      // bubbles in the throat
      const bubbles=Array.from({length:Math.round(wet*dur*15)},()=>({t:rnd(.02,Math.max(.03,dur-.09)),f:rnd(170,520),a:rnd(.3,.9)})).sort((a,b)=>a.t-b.t);
      let first=0;
      each(d,(t,i)=>{
        const u=t/dur;
        if(!(i&63)){F.forEach((f,k)=>{const fr=along(shapes[k],u)*size*rnd(.96,1.04);f.set(fr,fr/(WIDTH[k]*size*1.1));});
          drift=drift*.92+noise()*.08;wob=wob*.8+noise()*.2;}
        const p=along(pitch,u)*(1+drift*.28+Math.sin(TAU*4.7*t)*.022);
        ph+=p*len/RATE;
        if(ph>=1){ph-=1;odd=!odd;len=1+noise()*jitter*2.2;amp=1+noise()*jitter*3.2;if(Math.random()<.07)broken=Math.random()<sub;}
        // opening slowly, snapping shut: the snap is what carries
        const stroke=ph<.45?Math.sin(ph/.45*Math.PI)*.5:ph<.6?-Math.sin((ph-.45)/.15*Math.PI)*1.5:0;
        ph2=(ph2+p*.502/RATE)%1;const deep=(ph2<.32?Math.sin(ph2/.32*Math.PI):0)-.2;
        rp+=TAU*rough*(1+wob*.8)/RATE;
        const am=1-depth*(.5+.5*Math.sin(rp));
        const buzz=stroke*amp*(odd?1-(broken?.9:sub*.45):1);
        const src=(buzz*2.1+deep*sub*1.3+air(noise())*breath*2.4*(ph<.55?1:.35))*am;
        let s=F[0](src)*1.75+F[1](src)*1.25+F[2](src)*.65+F[3](src)*.32+low(src)*chest;
        while(first<bubbles.length&&t>bubbles[first].t+.05)first++;
        for(let k=first;k<bubbles.length&&bubbles[k].t<=t;k++){const b=bubbles[k],v=t-b.t;s+=Math.sin(TAU*b.f*(v+v*v*11))*decay(v,.011)*b.a*Math.min(1,v/.002);}
        const env=Math.min(1,t/attack,(dur-t)/release);
        return soft(thin(Math.tanh(s*drive)))*Math.max(0,env)**1.2;
      });
    },{peak:.85,fade:.03,head:.004});
  }
  const V1=o=>()=>voice(o);
  const VOICES={
    moan:[V1({dur:1.9,pitch:[84,112,98,70],vowels:['u','o','a','u'],rough:18,depth:.42,wet:.2}),
      V1({dur:1.4,pitch:[112,98,74],vowels:['o','a','er'],rough:23,depth:.48,breath:.42}),
      V1({dur:2.2,pitch:[70,96,88,62],vowels:['er','a','o','u'],rough:15,depth:.55,sub:.5,wet:.3}),
      V1({dur:1.3,pitch:[98,138,82],vowels:['e','er','o'],rough:27,depth:.5,breath:.38}),
      V1({dur:1.7,pitch:[130,150,118,90],vowels:['u','a','ae','o'],rough:21,depth:.4,breath:.5,jitter:.07}),
      V1({dur:1.5,pitch:[76,70,104,64],vowels:['o','u','a','u'],rough:30,depth:.6,sub:.55,wet:.6})],
    growl:[V1({dur:1.1,pitch:[62,80,52],vowels:['er','a','o'],rough:33,depth:.8,sub:.65,drive:3,wet:.35,jitter:.09}),
      V1({dur:1.35,pitch:[54,70,66,50],vowels:['o','er','a','er'],rough:27,depth:.85,sub:.7,drive:3.2,breath:.5,jitter:.1}),
      V1({dur:.85,pitch:[86,96,58],vowels:['ae','a','er'],rough:43,depth:.75,sub:.55,drive:3,breath:.45,jitter:.08}),
      V1({dur:1.0,pitch:[48,66,45],vowels:['u','o','u'],rough:22,depth:.8,sub:.75,drive:3.4,size:.9,wet:.8,jitter:.12})],
    snarl:[V1({dur:.66,pitch:[140,265,210,115],vowels:['er','a','ae'],rough:47,depth:.62,breath:.6,drive:3.4,attack:.022,release:.18,jitter:.09}),
      V1({dur:.56,pitch:[190,300,140],vowels:['ae','e','er'],rough:60,depth:.68,breath:.75,drive:3.6,attack:.016,release:.16,jitter:.1}),
      V1({dur:.78,pitch:[115,215,185,98],vowels:['o','ae','a','er'],rough:37,depth:.7,breath:.55,drive:3.3,attack:.028,release:.23,sub:.5,wet:.3}),
      V1({dur:.5,pitch:[230,320,175],vowels:['e','ae','a'],rough:70,depth:.55,breath:.9,drive:3.2,attack:.012,release:.14,jitter:.12})],
    die:[V1({dur:.95,pitch:[185,125,80,44],vowels:['a','er','o','u'],rough:30,depth:.55,wet:1.3,breath:.45,attack:.014,release:.38}),
      V1({dur:.75,pitch:[150,100,50],vowels:['ae','a','o'],rough:36,depth:.6,wet:1.6,breath:.55,attack:.012,release:.3}),
      V1({dur:1.15,pitch:[125,108,70,40],vowels:['o','a','er','u'],rough:23,depth:.68,wet:1,sub:.6,attack:.025,release:.5}),
      V1({dur:.66,pitch:[225,150,72],vowels:['e','a','er'],rough:45,depth:.5,wet:1.4,breath:.65,attack:.01,release:.26,jitter:.1}),
      V1({dur:.85,pitch:[160,190,90,55],vowels:['ae','e','o','u'],rough:52,depth:.6,wet:2,breath:.5,attack:.012,release:.34,jitter:.1})],
    shriek:[V1({dur:.85,pitch:[330,560,500,240],vowels:['er','ae','e','a'],rough:64,depth:.5,breath:.6,sub:.35,drive:2.8,size:1.18,attack:.03,release:.24,jitter:.07}),
      V1({dur:.62,pitch:[420,520,220],vowels:['e','ae','a'],rough:76,depth:.58,breath:.7,sub:.4,drive:3,size:1.18,attack:.018,release:.2,jitter:.09}),
      V1({dur:1.0,pitch:[260,470,380,430,200],vowels:['a','e','ae','e','er'],rough:55,depth:.55,breath:.55,sub:.45,drive:2.8,size:1.12,attack:.045,release:.3,jitter:.08})],
    roar:[V1({dur:1.8,pitch:[48,96,84,40],vowels:['u','a','a','o'],rough:26,depth:.7,sub:.7,drive:3.8,size:.74,breath:.55,attack:.08,release:.55,wet:.4,chest:.75}),
      V1({dur:1.45,pitch:[70,92,60,38],vowels:['o','ae','a','u'],rough:34,depth:.72,sub:.72,drive:4,size:.72,breath:.6,attack:.05,release:.45,chest:.7,jitter:.08}),
      V1({dur:2.0,pitch:[40,66,88,70,36],vowels:['er','o','a','er','u'],rough:21,depth:.75,sub:.75,drive:3.8,size:.7,breath:.5,attack:.14,release:.7,wet:.7,chest:.8,jitter:.09})],
    grunt:[V1({dur:.38,pitch:[165,142,96],vowels:['a','er','u'],rough:30,depth:.2,sub:.1,breath:.35,drive:2,attack:.012,release:.18,jitter:.03}),
      V1({dur:.45,pitch:[192,160,105],vowels:['ae','a','o'],rough:35,depth:.26,sub:.1,breath:.3,drive:2,attack:.012,release:.2,jitter:.035}),
      V1({dur:.32,pitch:[150,175,110],vowels:['e','er','u'],rough:28,depth:.2,sub:.1,breath:.5,drive:2,attack:.01,release:.16,jitter:.03})]};
  // rattling breath close by: in, then out
  const breath=()=>render(1.3,d=>{const bp=filter('bp',900,1.8),wet=filter('bp',rnd(380,520),3),r=rnd(24,34);
    each(d,(t,i)=>{const inn=t<.5,u=inn?t/.5:(t-.56)/.74,e=u>0&&u<1?Math.sin(u*Math.PI)**1.4:0;
      if(!(i&63))bp.set(inn?900+900*u:1200-750*u);
      return (bp(noise())*(inn?.9:1.2)+wet(noise())*(inn?.5:1.3))*e*(.55+.45*Math.sin(TAU*r*t+Math.sin(t*19)*2));});},{peak:.7,fade:.05,head:.01});
  // a dragging foot
  const shuffle=()=>render(.5,d=>{const lp=filter('lp',rnd(240,330)),bp=filter('bp',rnd(1100,1900),1.2);
    each(d,t=>lp(noise())*decay(t,.035)*2.4+bp(noise())*(t>.08&&t<.42?Math.sin((t-.08)/.34*Math.PI)**2:0)*.5*(.5+.5*noise()));},{peak:.7,head:.003});
  // all of them together, far off: many moans laid round a loop that has no seam
  const crowd=()=>{const n=Math.round(13*RATE),ears=[new Float32Array(n),new Float32Array(n)],pool=[...kit.moan,...kit.growl];
    for(let k=0;k<34;k++){const src=pick(pool).getChannelData(0),rate=rnd(.74,1.16),gain=rnd(.18,.65),pan=rnd(.08,.92),at=Math.floor((k+Math.random())/34*n);
      for(let i=0;i*rate<src.length-1;i++){const x=i*rate,j=x|0,v=(src[j]+(src[j+1]-src[j])*(x-j))*gain,o=(at+i)%n;ears[0][o]+=v*(1-pan);ears[1][o]+=v*pan;}}
    let max=0;for(const d of ears){const lp=filter('lp',1150);for(let i=n-4000;i<n;i++)lp(d[i]);for(let i=0;i<n;i++){d[i]=lp(d[i]);max=Math.max(max,Math.abs(d[i]));}}
    for(const d of ears)for(let i=0;i<n;i++)d[i]*=.7/(max||1);
    return pair(ears[0],ears[1]);};

  // a coin: a small bright bell
  const coin=()=>render(.45,d=>each(d,t=>(Math.sin(TAU*1980*t)+.7*Math.sin(TAU*2640*t)*decay(t,.09)+.35*Math.sin(TAU*3960*t)*decay(t,.05))*decay(t,.11)),{peak:.55,fade:.05});

  // ----- the world -----
  const boom=()=>render(2.4,d=>{const lp=filter('lp',200),mid=filter('lp',rnd(500,800));let ph=0;
    each(d,(t,i)=>{if(!(i&127))lp.set(90+260*decay(t,.35));ph+=TAU*(30+38*decay(t,.18))/RATE;
      return lp(noise())*decay(t,.6)*2.4+Math.sin(ph)*decay(t,.45)*.9+mid(noise())*decay(t,.08)*.6+lp(noise())*decay(t-.45,.5)*.7;});},{peak:.85,fade:.3,head:.012});
  // sounds that go round without a seam: the end is folded into the start
  function loop(seconds,fill,peak=.7){
    const over=.4,d=new Float32Array(Math.ceil((seconds+over)*RATE));fill(d);
    const n=Math.round(seconds*RATE),m=d.length-n,out=d.slice(0,n);
    for(let i=0;i<m;i++){const k=i/m;out[i]=d[i]*Math.sqrt(k)+d[n+i]*Math.sqrt(1-k);}
    let max=0;for(const v of out)max=Math.max(max,Math.abs(v));for(let i=0;i<n;i++)out[i]*=peak/(max||1);
    return buffer(out);
  }
  const wind=()=>loop(9,d=>{const lp=filter('lp',230),bp=filter('bp',420,2.2),high=filter('bp',900,6);
    each(d,(t,i)=>{if(!(i&255)){bp.set(390+150*Math.sin(TAU*t/4.5));high.set(880+260*Math.sin(TAU*t/9*2+2));}
      const gust=.5+.5*Math.sin(TAU*t/9*3+1);
      return lp(noise())*(.7+.4*Math.sin(TAU*t/9*2))+bp(noise())*(.2+.35*gust*gust)+high(noise())*.06*gust**3;});});
  const rotor=()=>loop(2,d=>{const lp=filter('lp',190);each(d,t=>{const k=(t*11)%1;return lp(noise())*(.15+Math.exp(-k*6)*1.6)+Math.sin(TAU*44*t)*Math.exp(-k*5)*.12;});});
  // burning barrels: a low roar, a hiss, and wood that spits
  const crackle=()=>loop(6,d=>{const lp=filter('lp',330),hiss=filter('hp',3500);each(d,(t,i)=>lp(noise())*(.2+.09*Math.sin(TAU*t*1.5)*Math.sin(TAU*t/3))+hiss(noise())*.012);
    for(let k=0;k<110;k++)knock(d,rnd(0,6.1),rnd(800,4200),3,rnd(.0008,.005),rnd(.04,.4));
    for(let k=0;k<9;k++){const at=rnd(0,6);knock(d,at,rnd(450,900),2,.012,rnd(.45,.8));knock(d,at+.01,rnd(2000,3000),4,.003,.4);}});
  const ease=x=>{const k=clamp(x,0,1);return k*k*(3-2*k);};
  // an air-raid siren somewhere across the city
  const siren=()=>render(8,d=>{const lp=filter('lp',950),a=filter('bp',620,1.4);let p1=0,p2=0;
    each(d,t=>{const f=t<2.6?250+300*ease(t/2.6):t<4.2?550+Math.sin(t*5)*5:550-320*ease((t-4.2)/3.8);
      p1=(p1+f/RATE)%1;p2=(p2+f*1.19/RATE)%1;
      const x=(p1<.5?1:-1)*.35+(p1*2-1)*.5+(p2*2-1)*.25;
      return (lp(x)*.7+a(x))*Math.min(1,t/1.2,(8-t)/2.4);});},{peak:.5,fade:.4,head:.05});

  // ----- music -----
  const hz=m=>440*Math.pow(2,(m-69)/12);
  // the chords: held notes for strings and choir, and the low notes the rhythm is played on
  const CHORD={Dm:{held:[50,57,62,65],low:[38,45,50]},Bb:{held:[46,53,58,62],low:[34,41,46]},F:{held:[48,53,57,65],low:[41,48,53]},C:{held:[48,55,60,64],low:[36,43,48]}};
  const taiko=(f,tau)=>render(.9,d=>{const lp=filter('lp',460),skin=filter('bp',f*3.1,2);let ph=0;
    each(d,t=>{ph+=TAU*(f+f*.9*decay(t,.02))/RATE;return Math.sin(ph)*decay(t,tau)+Math.sin(ph*1.59)*decay(t,tau*.4)*.3+lp(noise())*decay(t,.024)*1.1+skin(noise())*decay(t,.07)*.7;});},{head:.0015,fade:.1});
  const snare=()=>render(.34,d=>{const bp=filter('bp',1750,.9),hi=filter('hp',4000);each(d,t=>bp(noise())*decay(t,.055)*1.6+hi(noise())*decay(t,.09)*.35+Math.sin(TAU*188*t)*decay(t,.04)*.6);},{peak:.75});
  const hat=()=>render(.09,d=>{const hp=filter('hp',6500),lp=filter('lp',11000);each(d,t=>lp(hp(noise()))*decay(t,.014));},{peak:.6});
  const swell=()=>render(1.5,d=>{const hp=filter('hp',2600),bp=filter('bp',5200,.7);each(d,t=>bp(hp(noise()))*(t<1.1?(t/1.1)**3:decay(t-1.1,.13)));},{peak:.6,fade:.1});
  const crash=()=>render(2.2,d=>{const hp=filter('hp',3200),ring=filter('bp',6200,1.2);each(d,t=>{const n=noise();return (hp(n)*.7+ring(n))*decay(t,.5)*Math.min(1,t/.004);});},{peak:.55,fade:.4});
  // sawtooth strings or brass: several slightly different pitches behind a filter that opens and closes
  const saws=(midi,len,{open,close,tau,attack,release,voices=3,peak=.7})=>render(len,d=>{
    const f=hz(midi),ph=Array.from({length:voices},()=>Math.random()),lp=filter('lp',open,1.1),lp2=filter('lp',open*1.4);
    const inc=new Float64Array(voices);
    each(d,(t,i)=>{if(!(i&63)){const c=close+(open-close)*decay(t-attack,tau);lp.set(c);lp2.set(c*1.4);
        for(let k=0;k<voices;k++)inc[k]=f*(1+(k-(voices-1)/2)*.006)*(1+Math.sin(TAU*5.2*t+k*2)*.0025*Math.min(1,t*2))/RATE;}
      let s=0;for(let k=0;k<voices;k++){ph[k]+=inc[k];if(ph[k]>=1)ph[k]-=1;s+=ph[k]*2-1;}
      return lp2(lp(s))*Math.min(1,t/attack,(len-t)/release);});},{peak,fade:.02});
  const strings=m=>saws(m,.26,{open:1900,close:450,tau:.09,attack:.012,release:.11});
  const brass=m=>saws(m,1.3,{open:2300,close:520,tau:.5,attack:.06,release:.5,voices:4});
  const horn=m=>saws(m,.95,{open:1700,close:700,tau:.35,attack:.07,release:.35,voices:3});
  // a whole chord held: warm strings, or voices singing "ah"
  const held=(notes,choir)=>{const len=3.1,d=new Float32Array(Math.ceil(len*RATE));
    for(const m of notes){const f=hz(m),vib=rnd(4.6,5.6);
      for(let k=0;k<3;k++){let ph=Math.random(),inc=0;
        for(let i=0;i<d.length;i++){if(!(i&63))inc=f*(1+(k-1)*.0055+Math.sin(TAU*vib*i/RATE+k*2.1)*(choir?.006:.002))/RATE;ph+=inc;if(ph>=1)ph-=1;d[i]+=ph*2-1;}}}
    // the raw voices are replaced by what the filters let through
    if(choir){const a=filter('bp',760,5),b=filter('bp',1150,6),c=filter('bp',2650,8);for(let i=0;i<d.length;i++){const x=d[i];d[i]=a(x)+b(x)*.65+c(x)*.2;}}
    else{const lp=filter('lp',1000),lp2=filter('lp',1700);for(let i=0;i<d.length;i++){if(!(i&127))lp.set(750+650*Math.sin(Math.min(1,i/RATE/len)*Math.PI));d[i]=lp2(lp(d[i]));}}
    let max=0;for(const v of d)max=Math.max(max,Math.abs(v));
    for(let i=0;i<d.length;i++){const t=i/RATE;d[i]*=.62/(max||1)*Math.max(0,Math.min(1,t/.5,(len-t)/.85));}
    return buffer(d);};
  // a plucked string, bright and short
  const pluck=m=>render(.8,d=>{const f=hz(m);each(d,t=>(Math.sin(TAU*f*t)+.45*Math.sin(TAU*f*2*t)*decay(t,.12)+.22*Math.sin(TAU*f*3.01*t)*decay(t,.05))*decay(t,.2));},{peak:.6,head:.003,fade:.08});
  const drone=()=>loop(8,d=>{const lp=filter('lp',300),ph=[0,0,0,0],f=[hz(26),hz(33),hz(38)*1.003,hz(38)*.997];
    each(d,(t,i)=>{if(!(i&127))lp.set(230+130*Math.sin(TAU*t/8));let s=0;for(let k=0;k<4;k++){ph[k]=(ph[k]+f[k]/RATE)%1;s+=(ph[k]*2-1)*(k<2?.6:.4);}return lp(s);});},.6);

  // ---------- the list of samples, made a few at a time so the game never stalls ----------
  let need=0,made=0,planned=false,working=false;
  function plan(){
    const add=(name,make,count=1)=>{kit[name]=[];for(let i=0;i<count;i++)jobs.push(()=>kit[name].push((Array.isArray(make)?make[i]:make)()));};
    // first: the rifle, the voices and what the betting screen plays
    add('shot',gunshot,6);add('tail',gunTail,3);add('action',action,2);add('flesh',flesh,3);add('skull',skull,3);
    add('tick',()=>tick(1750));add('tickKill',()=>tick(1320,1980));
    for(const k in MECH)add(k,MECH[k]);
    add('casing',casing,3);add('coin',coin);
    add('taiko',()=>taiko(58,.24));add('tom',()=>taiko(92,.13));add('snare',snare);add('hat',hat,2);
    for(const k in VOICES)add(k,VOICES[k],VOICES[k].length);
    for(const m of [34,36,38,41,43,45,46,48,50,53])add('str'+m,()=>strings(m));
    for(const m of [...new Set(Object.values(CHORD).flatMap(c=>c.held.map(n=>n+12)))])add('pluck'+m,()=>pluck(m));
    for(const k in CHORD)add('pad'+k,()=>held(CHORD[k].held,false));
    need=jobs.length;
    // then the rest: the sounds that never stop first
    add('drone',drone);add('wind',wind);add('rotor',rotor);add('crackle',crackle);
    add('breath',breath,3);add('step',shuffle,3);add('crowd',crowd);
    add('boom',boom,2);add('far',farShot,2);add('swell',swell);add('crash',crash);
    for(const m of [38,43,45,46,50,53,54,57,62])add('brass'+m,()=>brass(m));
    for(const m of [60,62,64,65,67,69,70,72])add('horn'+m,()=>horn(m));
    for(const k in CHORD)add('choir'+k,()=>held(CHORD[k].held,true));
    add('siren',siren);
  }
  function make(){jobs.shift()();if(++made>=need)ready=true;beds();}
  function work(){
    const end=performance.now()+9;
    while(jobs.length&&performance.now()<end)make();
    if(jobs.length)setTimeout(work,12);else working=false;
  }
  const carryOn=()=>{if(!working&&jobs.length){working=true;setTimeout(work,0);}};
  // make the samples while the game loads; returns how much is done (0..1), or 1 if it must wait for a touch
  function prepare(ms){
    try{new AudioBuffer({length:1,sampleRate:RATE});}catch(e){return 1;}
    if(!planned){planned=true;plan();}
    const end=performance.now()+ms;
    while(made<need&&performance.now()<end)make();
    if(made<need)return made/need;
    carryOn();return 1;
  }

  // ---------- the mixing desk ----------
  function desk(){
    // a ceiling over everything: loud moments bend, they never crackle
    const sum=ctx.createGain();sum.gain.value=LEVEL.master;
    const top=ctx.createWaveShaper(),curve=new Float32Array(1025);
    for(let i=0;i<1025;i++){const x=i/512-1,a=Math.abs(x);curve[i]=Math.sign(x)*(a<.7?a:.7+.24*Math.tanh((a-.7)/.24));}
    top.curve=curve;top.oversample='2x';sum.connect(top);top.connect(ctx.destination);
    // everything but the rifle is gently squeezed; the rifle keeps its whole punch
    const press=ctx.createDynamicsCompressor();press.threshold.value=-18;press.knee.value=12;press.ratio.value=4;press.attack.value=.006;press.release.value=.25;
    press.connect(sum);
    // the music and the far noises step back for a moment at each shot
    behind=ctx.createGain();behind.connect(press);
    bus={};for(const k of ['guns','voices','world','music']){bus[k]=ctx.createGain();bus[k].gain.value=0;bus[k].connect(k==='guns'?sum:k==='voices'?press:behind);}
    // the echo of a street between tall buildings
    verb=ctx.createConvolver();const len=Math.round(ctx.sampleRate*1.7),ir=ctx.createBuffer(2,len,ctx.sampleRate);
    for(let c=0;c<2;c++){const d=ir.getChannelData(c);let low=0;
      for(let i=0;i<len;i++){const t=i/ctx.sampleRate;low+=(noise()-low)*.28;d[i]=low*Math.exp(-t/.42)*Math.min(1,t/.02);}
      for(const [at,a] of [[.085+c*.013,.5],[.17-c*.011,.34],[.31+c*.02,.2]]){const s=Math.round(at*ctx.sampleRate);for(let i=0;i<180;i++)d[s+i]+=noise()*a*(1-i/180);}}
    verb.buffer=ir;const back=ctx.createGain();back.gain.value=.5;verb.connect(back);back.connect(press);
    levels(0);
  }
  function levels(time=.15){
    if(!bus)return;
    for(const k in bus){const want=(k==='music'?on.music:on.sfx)?LEVEL[k]:0;
      if(time)bus[k].gain.setTargetAtTime(want,ctx.currentTime,time);else bus[k].gain.value=want;}
  }
  // play one sample
  function play(buffer,{to='guns',gain=1,rate=1,pan=0,at=0,low=0,echo=0,loop:again=false}={}){
    if(!ctx||!buffer||(to==='music'?!on.music:!on.sfx))return null;
    const when=ctx.currentTime+at,src=ctx.createBufferSource(),g=ctx.createGain();src.buffer=buffer;src.playbackRate.value=rate;src.loop=again;g.gain.value=gain;
    let end=src;
    if(low){const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=low;end.connect(f);end=f;}
    end.connect(g);end=g;
    if(pan&&ctx.createStereoPanner){const p=ctx.createStereoPanner();p.pan.value=clamp(pan,-1,1);end.connect(p);end=p;}
    end.connect(bus[to]);
    if(echo){const e=ctx.createGain();e.gain.value=echo*LEVEL[to];end.connect(e);e.connect(verb);}
    src.start(when);return {src,gain:g};
  }
  const one=(name,opts)=>{const l=kit[name];return l&&l.length?play(pick(l),opts):null;};

  // sounds that never stop
  // each starts as soon as its sample has been made
  const bed={};
  const BEDS={wind:['wind','world',.22],rotor:['rotor','world',.1],fire:['crackle','world',.3],crowd:['crowd','voices',0],drone:['drone','music',.13]};
  function beds(){
    if(!bus)return;
    for(const key in BEDS){if(bed[key])continue;const [name,to,gain]=BEDS[key],b=kit[name]&&kit[name][0];if(!b)continue;
      const src=ctx.createBufferSource(),g=ctx.createGain();src.buffer=b;src.loop=true;g.gain.value=gain;src.connect(g);g.connect(bus[to]);src.start();bed[key]=g;}
  }
  function unlock(){
    if(!ctx){
      const AC=window.AudioContext||window.webkitAudioContext;
      if(!options.context&&!AC)return;
      try{ctx=options.context||new AC({latencyHint:'interactive'});}catch(e){return;}
      desk();if(!planned){planned=true;plan();}
      // the rifle first, so the very first shot is heard
      for(let i=0;i<11&&jobs.length;i++)make();
      if(options.context)while(jobs.length)make();
      beds();if(jobs.length)carryOn();else ready=true;
    }
    // some phones also say 'interrupted', after a call or another app
    if(ctx.state!=='running'&&ctx.state!=='closed'&&!options.context)ctx.resume().catch(()=>{});
  }

  // ---------- what the game asks for ----------
  const now=()=>ctx?ctx.currentTime:0;
  let lastCasing=-9,duck=0,ringing=null;
  function shot(){
    if(!ctx)return;
    const t=now();
    one('shot',{gain:rnd(.9,1),rate:rnd(.965,1.035),pan:.08,echo:.1});
    // only the newest echo rolls on, so that fast fire stays clean
    if(ringing){ringing.gain.gain.setTargetAtTime(.0001,t,.028);ringing.src.stop(t+.25);}
    ringing=one('tail',{gain:.62,rate:rnd(.94,1.06),at:.012});
    one('action',{gain:.16,pan:.28,at:.028,rate:rnd(.95,1.06)});
    if(t-lastCasing>.17){lastCasing=t;one('casing',{gain:.1,rate:rnd(.9,1.12),pan:.5,at:rnd(.4,.55)});}
    if(behind){const g=behind.gain;g.cancelScheduledValues(t);g.setTargetAtTime(.55,t,.012);g.setTargetAtTime(1,t+.18,.28);}
  }
  const mech=cue=>one(cue,{gain:cue==='dry'?.3:.5,pan:.25,rate:rnd(.97,1.03),echo:.05});
  // where a sound comes from: quieter, duller and to one side
  function place(p){
    const d=Math.hypot(p[0],p[2]);
    return {pan:clamp(p[0]/(Math.abs(p[2])+1.5),-.85,.85),gain:1/(1+Math.max(0,d-2.5)*.13),low:Math.round(9000/(1+Math.max(0,d-3)*.17))};
  }
  function hit(p,part,killed){
    if(!p)return;const w=place(p);
    one(part==='head'?'skull':'flesh',{gain:w.gain*(killed?.85:.6),pan:w.pan,low:w.low,rate:rnd(.9,1.1),at:.02,echo:.08});
    one(killed?'tickKill':'tick',{gain:killed?.2:.1,rate:part==='head'?1.25:1});
  }
  const talking=[];let lastVoice={};
  // a zombie's voice; only a few at once, so each one can be heard
  function say(type,p,{gain=1,force=false,rate=1}={}){
    if(!ctx)return false;
    const t=now();while(talking.length&&talking[0]<=t)talking.shift();
    if(!force&&(talking.length>=4||t-(lastVoice[type]??-9)<(type==='moan'?.5:.16)))return false;
    if(talking.length>=7)return false;
    const w=place(p),l=kit[type];if(!l||!l.length)return false;
    const b=pick(l);lastVoice[type]=t;talking.push(t+b.duration*.8);talking.sort((a,b)=>a-b);
    play(b,{to:'voices',gain:w.gain*gain,pan:w.pan,low:w.low,rate:rate*rnd(.9,1.1),echo:.2*(1.1-w.gain)+.06});return true;
  }
  const voiceOf=kind=>kind===1?'shriek':kind===2?'roar':null;
  const windup=z=>say(voiceOf(z.kind)||'snarl',[z.x,1.6,z.z],{gain:.9,force:true});
  const death=(z)=>say('die',[z.x,1.5,z.z],{gain:.85,force:true,rate:z.kind===2?.7:z.kind===1?1.35:1});
  const brute=z=>say('roar',[z.x,1.8,Math.max(z.z,-9)],{gain:1,force:true});
  const flinch=z=>say('growl',[z.x,1.6,z.z],{gain:.5});
  function hurt(side=0){
    one('flesh',{gain:1,rate:.62,pan:side*.4});one('skull',{gain:.5,rate:.55,pan:side*.4,at:.015});
    one('boom',{gain:.35,rate:1.7,at:0});one('grunt',{to:'voices',gain:.75,at:.07,rate:rnd(.92,1.02)});
    one('snarl',{to:'voices',gain:.55,pan:side*.6,rate:.85});duck=1.1;
  }

  // ----- the music and the noises around, kept going frame by frame -----
  let mode='ready',step=0,next=0,farAt=0,boomAt=0,moanAt=0,heartAt=0,sirenAt=0,footAt=0,breathAt=0,level=1;
  const STEP=60/108/4;
  const SONG={ready:['Dm','Bb','F','C'],playing:['Dm','Dm','Bb','C']};
  // the tune: [step of four bars, note]
  const TUNE=[[0,62],[8,65],[12,69],[16,70],[24,69],[28,65],[32,69],[40,65],[44,72],[48,67],[56,64],[60,60]];
  const ARP=[0,1,2,3,2,1,3,1];
  function beatAt(at){
    if(mode!=='ready'&&mode!=='playing')return;
    const s=step%64,bar=step%16,cycle=Math.floor(step/64),name=SONG[mode][Math.floor(s/16)],chord=CHORD[name];
    const m=(sample,gain,more={})=>one(sample,{to:'music',gain,at,...more});
    const tune=gain=>{for(const [when,note] of TUNE)if(when===s){m('horn'+note,gain,{echo:.45});}};
    if(mode==='ready'){
      // before the fight: warm strings, a harp going round, a slow drum
      if(bar===0){m('pad'+name,.78,{echo:.25});m('str'+chord.low[0],.3);}
      if(!(bar&1))m('pluck'+(chord.held[ARP[bar>>1]]+12),bar%4?.26:.38,{pan:bar%4?.35:-.35,echo:.4});
      if(bar===0)m('taiko',.42,{echo:.4});if(bar===10)m('taiko',.2,{echo:.4});
      if(bar%4===2)m('hat',.14,{pan:.25});
      if(cycle%2===1)tune(.36);
      return;
    }
    if(bar===0||bar===8)m('taiko',.85,{echo:.15});
    if(bar===11||(level>1&&bar===6))m('taiko',.55);
    if(bar===14)m('tom',.5,{pan:-.3});
    if(!(bar&1))m('hat',bar%4?.14:.24,{pan:.3,rate:bar%4?1.12:1});
    // the strings drive it on: every other step, and every step from the third wave
    if(level>2||!(bar&1)){const n=chord.low[[0,0,1,0,2,0,1,0][(level>2?bar:bar>>1)%8]];m('str'+n,bar%4===0?.52:.34);}
    // the same an octave up, which small speakers can play
    if(level>1&&!(bar%4)){const up=chord.low[bar%8?1:2]+(bar%8?12:0);m('str'+(up>53?up-12:up),.2,{rate:2,pan:-.25});}
    if(bar===0&&level>1)m('pad'+name,level>3?.36:.5,{echo:.2});
    if(level>1&&(bar===4||bar===12))m('snare',level>2?.36:.24,{echo:.2});
    if(level>2&&(bar===3||bar===10))m('tom',.4,{pan:.3,rate:1.12});
    if(level>2&&cycle%2===1)tune(.42);
    if(level>2&&s===0)m('crash',.2);
    if(level>3&&bar===0)m('choir'+name,.5,{echo:.35});
    if(level>2&&s>=60)m('snare',.12+(s-60)*.08);
    if(level>4&&bar===2)m('tom',.5,{rate:1.3});
  }
  function update(state){
    if(!ctx||!ready||ctx.state!=='running'&&!options.context)return;
    const t=now(),playing=state.mode==='playing';
    if(state.mode!==mode){mode=state.mode;step=0;next=t+.05;}
    level=Math.min(5,Math.max(1,state.wave||1));
    if(next<t-.3)next=t+.02;
    while(next<t+.18){beatAt(Math.max(0,next-t));next+=STEP;step++;}
    // the music steps back when the player is struck, and when the round is lost
    duck=Math.max(0,duck-(state.dt||.016));
    if(on.music)bus.music.gain.setTargetAtTime(LEVEL.music*(duck>0?.35:1)*(mode==='over'?.55:1),t,.12);
    const near=(state.zombies||[]).filter(z=>z.state!=='dead'&&z.z>-18);
    if(bed.drone)bed.drone.gain.setTargetAtTime(playing?.11:.13,t,.4);
    // the mass of them, louder the more there are
    if(bed.crowd)bed.crowd.gain.setTargetAtTime(playing?Math.min(.42,.1+near.length*.014):mode==='over'?.26:.12,t,.8);
    // the helicopter comes down while a bet waits for it
    if(bed.rotor)bed.rotor.gain.setTargetAtTime(state.pickup?.8:.1,t,state.pickup?1.1:.7);
    // the war going on around the yard
    if(t>farAt){farAt=t+rnd(3.5,9);const pan=rnd(-.8,.8),n=2+Math.floor(rnd(0,6)),gap=rnd(.08,.13);for(let i=0;i<n;i++)one('far',{to:'world',gain:rnd(.18,.3),pan,at:i*gap,rate:rnd(.9,1.1),echo:.55});}
    if(!boomAt)boomAt=t+rnd(4,8);
    if(t>boomAt){boomAt=t+rnd(8,17);const pan=rnd(-.9,.9);one('boom',{to:'world',gain:rnd(.4,.65),pan,rate:rnd(.8,1.15),echo:.45});if(options.onBoom)options.onBoom(pan);}
    if(!sirenAt)sirenAt=t+rnd(7,12);
    if(t>sirenAt){sirenAt=t+rnd(30,55);one('siren',{to:'world',gain:.3,pan:rnd(-.7,.7),low:1400,echo:.7});}
    // the horde
    if(t>moanAt&&state.zombies){
      moanAt=t+(playing?rnd(.35,1.1)/(1+near.length*.06):rnd(1.2,2.8));
      if(near.length){const z=pick(near);say(z.kind===2?'roar':z.kind===1&&Math.random()<.4?'shriek':Math.random()<.6?'moan':'growl',[z.x,1.6,z.z],{gain:playing?.75:.5});}
    }
    // feet and breath of the ones that have come close
    if(playing&&t>footAt){const close=near.filter(z=>z.z>-8&&z.state==='walk');footAt=t+rnd(.22,.5);
      if(close.length){const z=pick(close),w=place([z.x,0,z.z]);one('step',{to:'voices',gain:w.gain*.4,pan:w.pan,low:w.low,rate:rnd(.85,1.15)});}}
    if(playing&&t>breathAt){const close=near.filter(z=>z.z>-4.5);breathAt=t+rnd(1,2.2);
      if(close.length){const z=pick(close),w=place([z.x,1.6,z.z]);one('breath',{to:'voices',gain:w.gain*.55,pan:w.pan,rate:rnd(.85,1.1),echo:.04});}}
    // a heartbeat on the last life
    if(playing&&state.lives===1&&t>heartAt){heartAt=t+.82;one('taiko',{to:'world',gain:.8,rate:.72,low:200});one('taiko',{to:'world',gain:.55,rate:.68,low:180,at:.19});}
  }
  // ----- moments -----
  const ring=(notes,gap,gain,at=0)=>notes.forEach((n,i)=>one('pluck'+n,{to:'music',gain,at:at+i*gap,pan:(i%2?.25:-.25),echo:.35}));
  function begin(){one('swell',{to:'music',gain:.45});for(const n of [38,45,50])one('brass'+n,{to:'music',gain:.34,at:1.05,echo:.4});
    one('taiko',{to:'music',gain:1,at:1.08,echo:.5});one('crash',{to:'music',gain:.3,at:1.08});say('roar',[-3,1.8,-9],{gain:.8,force:true});}
  function wave(n){
    if(n<2)return;
    one('swell',{to:'music',gain:.35});
    for(const [m,at] of [[45,.85],[46,1.1],[50,1.35]])one('brass'+m,{to:'music',gain:.34,at,echo:.35});
    one('taiko',{to:'music',gain:.9,at:1.35,echo:.4});one('crash',{to:'music',gain:.26,at:1.35});say('roar',[(Math.random()-.5)*6,1.8,-8],{gain:.85,force:true});
  }
  function over(status){
    if(status!=='overrun'){
      [[50,0],[54,.16],[57,.32],[62,.55]].forEach(([n,at])=>one('brass'+n,{to:'music',gain:.45,at,echo:.4}));
      one('choirF',{to:'music',gain:.3,at:.5,rate:1.12,echo:.4});one('crash',{to:'music',gain:.35,at:.55});
      one('swell',{to:'music',gain:.4,at:.0});one('taiko',{to:'music',gain:1,at:.55,echo:.5});one('taiko',{to:'music',gain:.8,at:.85,echo:.5});
    } else {
      one('boom',{gain:.75,rate:.75,echo:.4});one('choirDm',{to:'music',gain:.4,at:.9,rate:.75,echo:.5});
      for(const [m,at] of [[46,.35],[45,.95],[38,1.6]])one('brass'+m,{to:'music',gain:.45,at,echo:.5,rate:.99});
      for(let i=0;i<6;i++)one(pick(['snarl','growl','shriek','roar']),{to:'voices',gain:.65,at:.1+i*.26,pan:rnd(-.8,.8),rate:rnd(.85,1.1)});
    }
  }
  // several kills close together
  function streak(n){one('tom',{to:'music',gain:.6,rate:1.15+Math.min(5,n)*.05,echo:.3});ring(n>4?[70,74,77]:[69,74],.07,.22);}
  // the multiplier passes break-even, or a mark further up
  function milestone(k){ring([[62,69,74],[65,69,77],[67,72,76],[69,74,77]][Math.min(3,k)],.085,.34);one('coin',{gain:.12,at:.2,rate:1+k*.07});}
  const click=()=>one('boltForward',{gain:.35,rate:1.15});
  const count=()=>{one('taiko',{to:'music',gain:.75,echo:.35});one('tick',{gain:.16,rate:.75});one('pluck74',{to:'music',gain:.3,echo:.3});};
  // the radio call for the helicopter, and the money arriving
  const pickup=()=>{one('tick',{gain:.28,rate:.62});one('tick',{gain:.28,rate:.82,at:.11});one('swell',{to:'music',gain:.25});};
  function cash(){for(let i=0;i<7;i++)one('coin',{gain:.3-i*.015,rate:1+i*.055+rnd(-.01,.01),at:i*.072,pan:rnd(-.3,.3)});
    ring([62,65,69,74,77],.075,.28,.05);one('brass50',{to:'music',gain:.24,at:.08,echo:.3});one('brass57',{to:'music',gain:.2,at:.26,echo:.35});}
  function set(k,v){on[k]=!!v;keep('us-'+k,on[k]);levels(.08);}
  if(typeof document!=='undefined'&&!options.context)document.addEventListener('visibilitychange',()=>{if(!ctx)return;if(document.hidden)ctx.suspend().catch(()=>{});else ctx.resume().catch(()=>{});});
  return {prepare,unlock,shot,mech,hit,say,windup,death,brute,flinch,hurt,update,begin,wave,over,streak,milestone,click,count,pickup,cash,set,on,kit,
    get ready(){return ready;},get context(){return ctx;}};
}
