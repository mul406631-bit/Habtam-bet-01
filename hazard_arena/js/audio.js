// All sound and music are made in code with WebAudio, so there are no audio files to download.
// The music follows the round: a confident groove while betting, a heartbeat before the start,
// then it grows a step each time the multiplier climbs, cuts dead when the car is destroyed
// and turns into a celebration at the finish.
// Everything is built from clean tones and short hits: no steady hiss or buzz.
// Browsers only allow sound after the first touch, so everything starts then.
function createAudio(run){
  const saved=(k,d)=>{try{const v=localStorage.getItem(k);return v===null?d:v==='1';}catch(e){return d;}};
  const keep=(k,v)=>{try{localStorage.setItem(k,v?'1':'0');}catch(e){}};
  const on={all:!saved('ha-muted',false),sfx:saved('ha-sfx',true),music:saved('ha-music',true)};
  const LEVEL={master:.58,sfx:.8,music:.55};
  let ctx=null,master,sfx,music,cut,pump,echo,meter,kit=null,engine=null;
  let beat=0,when=0,since=0,mode='betting',lastTick=0,lastT=0,heardAt={},quietUntil=0,played=[];
  const live=()=>!!kit&&ctx.state==='running';
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const hz=m=>440*Math.pow(2,(m-69)/12), TAU=Math.PI*2;
  // how far the run has climbed: 1 to 5
  const levelOf=m=>m<2?1:m<3.5?2:m<5?3:m<7.5?4:5;

  // ---------- instruments, prepared once as samples ----------
  const TUNED=24000;
  function sample(seconds,fill,rate=ctx.sampleRate){
    const b=ctx.createBuffer(1,Math.ceil(seconds*rate),rate),d=b.getChannelData(0);
    fill(d,rate);
    let peak=0;for(const v of d)peak=Math.max(peak,Math.abs(v));
    // very short fades at both ends, so nothing clicks
    const head=rate*.002,tail=rate*.02;
    for(let i=0;i<d.length;i++)d[i]*=.9/(peak||1)*Math.min(1,i/head,(d.length-1-i)/tail);
    return b;
  }
  // a note made of overtones; the higher ones die away faster, which gives it its bite
  const synth=(len,decay,bright,overtones,detune=0)=>midi=>sample(len,(d,r)=>{const f=hz(midi);
    for(let k=0;k<overtones.length;k++){const n=k+1;if(f*n>9000)break;
      for(const df of detune?[1-detune,1+detune]:[1]){const step=TAU*f*n*df/r;
        for(let i=0;i<d.length;i++){const t=i/r;d[i]+=Math.sin(step*i)*overtones[k]*Math.exp(-t*(decay+k*bright));}}}},TUNED);
  const bassNote=synth(.32,7,5,[1,.7,.42,.22,.12]);
  const pluckNote=synth(.45,9,3,[1,.5,.28,.12]);
  const leadNote=synth(.55,4.5,1.2,[1,.45,.28,.14],.004);
  const chord=notes=>sample(1.8,(d,r)=>{for(const m of notes)for(const df of [.997,1.003]){const step=TAU*hz(m)*df/r;
    for(let i=0;i<d.length;i++){const t=i/r;d[i]+=(Math.sin(step*i)+.2*Math.sin(2*step*i))*Math.min(1,t*9)*Math.exp(-t*1.5);}}},TUNED);
  // drums
  const kick=()=>sample(.36,(d,r)=>{let ph=0;for(let i=0;i<d.length;i++){const t=i/r;ph+=TAU*(55+130*Math.exp(-t*36))/r;
    d[i]=Math.tanh(1.7*Math.sin(ph))*Math.exp(-t*11);}});
  const hiss=(len,decay,smooth)=>sample(len,(d,r)=>{let low=0;for(let i=0;i<d.length;i++){const t=i/r,w=Math.random()*2-1;low+=(w-low)*smooth;d[i]=(w-low)*Math.exp(-t*decay);}});
  const clap=()=>sample(.22,(d,r)=>{let a=0,b=0;for(let i=0;i<d.length;i++){const t=i/r,w=Math.random()*2-1;a+=(w-a)*.45;b+=(a-b)*.14;
    const hit=t<.03?Math.exp(-((t%.01)*420)):Math.exp(-(t-.03)*28);d[i]=(a-b)*hit;}});
  const snare=()=>sample(.16,(d,r)=>{let a=0,b=0;for(let i=0;i<d.length;i++){const t=i/r,w=Math.random()*2-1;a+=(w-a)*.5;b+=(a-b)*.12;
    d[i]=(a-b)*Math.exp(-t*34)+.7*Math.sin(TAU*185*t)*Math.exp(-t*30);}});
  const boom=()=>sample(1.2,(d,r)=>{let ph=0;for(let i=0;i<d.length;i++){const t=i/r;ph+=TAU*(48+95*Math.exp(-t*12))/r;
    d[i]=Math.tanh(1.5*Math.sin(ph))*Math.exp(-t*3.2);}});
  // the explosion: a dull, deep burst (the sharp top is filtered away) with two rumbling knocks
  const blast=()=>sample(1.5,(d,r)=>{let a=0,b=0,ph=0;for(let i=0;i<d.length;i++){const t=i/r,w=Math.random()*2-1;
    const open=.045+.3*Math.exp(-t*9);a+=(w-a)*open;b+=(a-b)*open;
    ph+=TAU*(40+80*Math.exp(-t*9))/r;
    d[i]=b*3.2*(Math.exp(-t*4.2)+.45*Math.exp(-Math.pow((t-.32)*11,2)))+.9*Math.tanh(1.6*Math.sin(ph))*Math.exp(-t*3.6);}});
  // into the lava: a soft heavy splash with a few bubbles
  const splash=()=>sample(.9,(d,r)=>{let a=0,b=0;for(let i=0;i<d.length;i++){const t=i/r,w=Math.random()*2-1;a+=(w-a)*.14;b+=(a-b)*.14;
    let v=b*2.4*Math.min(1,t*30)*Math.exp(-t*5.5);
    for(const [at,f] of [[.12,150],[.27,205],[.41,128],[.55,178]]){const u=t-at;if(u>0&&u<.16)v+=.45*Math.sin(TAU*(f*u+f*2.6*u*u))*Math.exp(-u*22);}
    d[i]=v;}});

  // an original round in E minor: Em, C, G, D
  const CHORDS=[{root:40,triad:[64,67,71]},{root:36,triad:[64,67,72]},{root:43,triad:[62,67,71]},{root:38,triad:[62,66,69]}];
  // the hook, four bars of sixteen steps: [step, note]
  const HOOK=[[0,76],[2,76],[4,79],[7,83],[10,81],[12,79],[14,76],  [16,76],[19,79],[22,76],[24,72],[28,74],[30,76],
    [32,79],[34,79],[36,83],[39,86],[42,83],[44,79],  [48,81],[51,78],[54,81],[56,86],[60,83],[62,81]];
  const TEMPO={betting:108,ready:108,run:134,crashed:108,finished:124};

  function build(){
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return false;
    ctx=new AC();
    const limit=ctx.createDynamicsCompressor();limit.threshold.value=-9;limit.knee.value=8;limit.ratio.value=6;limit.attack.value=.004;limit.release.value=.18;
    meter=ctx.createAnalyser();meter.fftSize=2048;limit.connect(meter);meter.connect(ctx.destination);
    master=gain(on.all?LEVEL.master:0,limit);sfx=gain(on.sfx?LEVEL.sfx:0,master);music=gain(on.music?LEVEL.music:0,master);
    // cut: quiets the music at the big moments; pump: ducks bass and chords under each kick
    cut=gain(1,music);pump=gain(1,cut);
    const delay=ctx.createDelay(1),soft=ctx.createBiquadFilter(),again=gain(.3,delay),send=gain(.34,delay),wet=gain(.8,cut);
    delay.delayTime.value=.34;soft.type='lowpass';soft.frequency.value=2600;delay.connect(soft);soft.connect(again);soft.connect(wet);
    echo=gain(1,cut);echo.connect(send);
    setTimeout(prepare,30);              // a moment later, so the first touch is answered at once
    return true;
  }
  function prepare(){
    // the engine: one soft hum that rises with the car's speed
    const out=gain(0,sfx),filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=420;filter.Q.value=.6;filter.connect(out);
    const voices=[['sine',1,.7],['triangle',1.5,.2],['sine',2,.2]].map(([type,ratio,level])=>{
      const o=ctx.createOscillator();o.type=type;o.frequency.value=80*ratio;o.connect(gain(level,filter));o.start();return {o,ratio};});
    engine={out,voices};
    // one instrument at a time, in short turns, so the picture never freezes
    const made={bass:{},pluck:{},lead:{},pad:[]},jobs=[];
    const bank=(name,make,list)=>new Set(list).forEach(m=>jobs.push(()=>made[name][m]=make(m)));
    bank('bass',bassNote,CHORDS.flatMap(c=>[c.root,c.root+12]));
    bank('pluck',pluckNote,CHORDS.flatMap(c=>[...c.triad,c.triad[0]+12].map(m=>m+12)));
    bank('lead',leadNote,HOOK.map(h=>h[1]));
    CHORDS.forEach((c,i)=>jobs.push(()=>made.pad[i]=chord(c.triad)));
    Object.entries({kick,clap,snare,boom,blast,splash,hat:()=>hiss(.05,95,.62),open:()=>hiss(.16,26,.62)}).forEach(([name,make])=>jobs.push(()=>made[name]=make()));
    (function work(){const t0=performance.now();
      while(jobs.length&&performance.now()-t0<12) jobs.shift()();
      if(jobs.length){setTimeout(work,8);return;}
      kit=made;when=ctx.currentTime+.1;setInterval(schedule,50);})();
  }
  function gain(v,to){const g=ctx.createGain();g.gain.value=v;g.connect(to);return g;}
  function play(b,{vol=.5,rate=1,to=sfx,at,pan=0,delay=0}={}){
    if(!live())return;
    const s=ctx.createBufferSource(),g=ctx.createGain();g.gain.value=vol;
    let p=null;if(pan&&ctx.createStereoPanner){p=ctx.createStereoPanner();p.pan.value=pan;g.connect(p);p.connect(to);}else g.connect(to);
    s.buffer=b;s.playbackRate.value=rate;s.connect(g);s.start(at??ctx.currentTime+delay);
    s.onended=()=>{g.disconnect();if(p)p.disconnect();};
  }
  // one smooth note that fades in quickly and dies away
  function tone(freq,dur,{type='sine',vol=.2,delay=0,to=freq,attack=.012,swell=false}={}){
    if(!live())return;
    const t=ctx.currentTime+delay,o=ctx.createOscillator(),g=gain(0,sfx);
    o.type=type;o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,to),t+dur);
    g.gain.setValueAtTime(0,t);
    if(swell){g.gain.linearRampToValueAtTime(vol,t+dur*.9);g.gain.linearRampToValueAtTime(0,t+dur);}
    else{g.gain.linearRampToValueAtTime(vol,t+attack);g.gain.exponentialRampToValueAtTime(.0005,t+dur);}
    o.connect(g);o.start(t);o.stop(t+dur+.02);o.onended=()=>g.disconnect();
  }
  const bell=(freq,dur,vol,delay=0)=>{tone(freq,dur,{vol,delay});tone(freq*2,dur*.6,{vol:vol*.25,delay});};
  const tune=(notes,gap,dur,vol,delay=0)=>notes.forEach((m,i)=>bell(hz(m),i===notes.length-1?dur*2.4:dur,vol,delay+i*gap));
  const stab=(notes,dur,vol,delay=0)=>notes.forEach(m=>{tone(hz(m),dur,{type:'triangle',vol,delay});tone(hz(m+12),dur*.7,{vol:vol*.4,delay});});
  const hit=(vol,delay=0)=>{if(live())play(kit.boom,{vol,delay});};
  const riser=(dur,from,to,vol,delay=0)=>{tone(from,dur,{type:'triangle',vol,to,swell:true,delay});tone(from*1.5,dur,{vol:vol*.5,to:to*1.5,swell:true,delay});};
  // turns the music down to `level` for a while
  function duck(level,seconds){if(!live())return;const t=ctx.currentTime;cut.gain.cancelScheduledValues(t);cut.gain.setValueAtTime(cut.gain.value,t);
    cut.gain.linearRampToValueAtTime(level,t+.05);cut.gain.setValueAtTime(level,t+seconds);cut.gain.linearRampToValueAtTime(1,t+seconds+.5);}
  // the same sound at most once in `gap` milliseconds
  const once=(name,gap)=>{const now=performance.now();if(now-(heardAt[name]||-1e9)<gap)return false;heardAt[name]=now;return true;};
  const note=name=>{played.push(name);if(played.length>400)played.shift();};

  // ---------- music: sixteen steps to the bar, scheduled a little ahead of time ----------
  function schedule(){
    if(!live()||!on.music||!on.all)return;
    const name=run.state.phase;
    if(name!==mode){mode=name;beat=0;}                       // every part starts on the first beat
    const step=60/TEMPO[name]/4;
    if(when<ctx.currentTime)when=ctx.currentTime+.05;
    while(when<ctx.currentTime+.25){sixteenth(name,beat%16,Math.floor(beat/16),step);beat++;when+=step;}
  }
  function sixteenth(name,n,bar,step){
    const at=when,c=CHORDS[bar%4],s=run.state;
    const level=name==='run'?levelOf(s.multiplier):0;
    // from 7.50x everything moves up two semitones
    const up=level>=5?Math.pow(2,2/12):1;
    const power=level?[.9,.97,1.02,1.07,1.1][level-1]:1;
    const put=(b,vol,{to=cut,rate=1,pan=0}={})=>play(b,{vol:vol*power,rate,to,at,pan});
    const bass=(m,vol)=>put(kit.bass[m],vol,{to:pump,rate:up});
    const arp=(vol,i)=>{const notes=[...c.triad,c.triad[0]+12];put(kit.pluck[notes[i%4]+12],vol,{to:echo,rate:up,pan:i%2?.45:-.45});};
    const hook=vol=>{const i=(bar%4)*16+n;for(const [k,m] of HOOK)if(k===i)put(kit.lead[m],vol,{to:echo,rate:up});};
    const drum=vol=>{put(kit.kick,vol);pump.gain.setValueAtTime(.4,at);pump.gain.linearRampToValueAtTime(1,at+step*3);};
    const pad=vol=>{if(n===0)put(kit.pad[bar%4],vol,{to:pump,rate:up});};
    if(name==='betting'){
      // a groove that invites the next bet, with a drum roll in the last seconds
      const close=s.left<=4?clamp(1-s.left/4,.01,1):0;
      pad(.3);
      if(n%4===0)drum(.5);
      if(n%4===2)put(kit.hat,.16);
      if(n===4||n===12)put(kit.clap,.22);
      if([0,3,6,10,11,14].includes(n))bass(n===6||n===14?c.root+12:c.root,.34);
      if(bar%2){if(n%2===0)arp(.15,n/2);} else if(!close)hook(.17);
      if(close&&(close>.55||n%2===0))put(kit.snare,.07+close*.22);
    } else if(name==='ready'){
      if(n===0||n===3||n===8||n===11)drum(n%8?.32:.55);       // a heartbeat
      pad(.22);
    } else if(name==='run'){
      pad(.2+level*.015);
      if(n%4===0||(level>=5&&n===14))drum(.68);
      // 1: drums and a galloping bass
      if(n%4>=2)bass(n%8===7?c.root+12:c.root,.4);
      // 2: claps, hats and the first rising figure
      if(level>=2){if(n===4||n===12)put(kit.clap,.32);if(n%4===2)put(kit.open,.13+level*.012);if(n%2===0)arp(.12,n/2);}
      // 3: the figure runs twice as fast
      if(level>=3){if(n%2)arp(.1,n);put(kit.hat,n%2?.05:.08);}
      // 4: the tune comes in
      if(level>=4)hook(.24);
      // the last stretch before the finish
      if(s.t>35.5){const close=clamp((s.t-35.5)/4.5,0,1);if(close>.5||n%2===0)put(kit.snare,.07+close*.24);}
    } else if(name==='finished'){
      pad(.36);
      if(n%4===0)drum(.55);
      if(n===4||n===12)put(kit.clap,.32);
      if(n%4===2)put(kit.open,.14);
      if([0,6,8,14].includes(n))bass(c.root,.36);
      if(n%2===0)arp(.13,n/2);
      hook(.25);
    } else {
      // after the blast: only a quiet chord and a slow pulse
      pad(.26);if(n===0||n===8)drum(.28);
    }
  }

  function unlock(){
    if(!ctx&&!build())return;
    if(ctx.state!=='running'&&!document.hidden)ctx.resume().catch(()=>{});
  }
  ['pointerdown','keydown','touchend'].forEach(e=>addEventListener(e,unlock,{passive:true,capture:true}));
  document.addEventListener('visibilitychange',()=>{if(!ctx)return;document.hidden?ctx.suspend():ctx.resume().catch(()=>{});});

  function apply(){
    if(!ctx)return;const t=ctx.currentTime;
    master.gain.setTargetAtTime(on.all?LEVEL.master:0,t,.02);
    sfx.gain.setTargetAtTime(on.sfx?LEVEL.sfx:0,t,.02);
    music.gain.setTargetAtTime(on.music?LEVEL.music:0,t,.05);
  }

  // sounds of the road, as the car meets each thing
  const ROAD={
    jump(){tone(220,.42,{type:'triangle',vol:.17,to:660});tone(330,.42,{vol:.09,to:990});},
    land(){if(live()){play(kit.kick,{vol:.55});play(kit.snare,{vol:.14});}},
    loop(){riser(1.5,247,988,.13);},
    pass(){tone(740,.28,{type:'triangle',vol:.16,to:247});},
    laser(){tone(1480,.2,{vol:.15,to:370});tone(1976,.14,{vol:.08,to:494,delay:.06});},
    barrel(){tone(330,.2,{type:'triangle',vol:.16,to:165});}
  };

  return {
    unlock,
    get muted(){return !on.all;},get effects(){return on.sfx;},get music(){return on.music;},
    toggle(){on.all=!on.all;keep('ha-muted',!on.all);unlock();apply();return !on.all;},
    set(kind,value){on[kind]=!!value;keep('ha-'+kind,on[kind]);unlock();apply();},
    // ---------- the casino screen ----------
    ui(kind){
      note('ui:'+kind);
      if(kind==='tick'){if(once('tick',60))tone(1175,.07,{vol:.08,to:1319});}
      else if(kind==='select'){bell(659,.14,.11);bell(988,.22,.11,.06);}
      else if(kind==='open'){tone(660,.08,{vol:.08,to:990});}
      else if(kind==='placed'){if(once('placed',150)){hit(.28);tune([76,79,83,88],.06,.15,.11);}}
      else if(kind==='refused'){if(once('refused',200))tone(233,.25,{type:'triangle',vol:.16,to:185});}
      else if(kind==='auto'){tune([71,76],.08,.2,.1);}
      else if(kind==='deposit'){tune([72,76,79,84],.07,.18,.12);}
    },
    // a bet is paid: a cash register of bells and falling coins, longer for a bigger multiplier
    cash(multiplier){
      note('cash');duck(.45,.7);hit(.3);
      const notes=[76,79,83,88,91,95].slice(0,3+Math.min(3,Math.floor(multiplier/1.5)));
      tune(notes,.065,.2,.17);stab([64,71,76],.5,.05,.1);
      const coins=8+Math.min(14,Math.round(multiplier*2));
      for(let i=0;i<coins;i++)tone(2349+((i*7)%5)*196,.09,{vol:.045,delay:.2+i*.055});
    },
    // ---------- the run ----------
    count(n){
      note('count'+n);
      if(n){const m={3:71,2:74,1:78}[n]||71;hit(.42);bell(hz(m),.4,.22);stab([m-12],.35,.1);return;}
      hit(.75);bell(hz(83),.9,.2);stab([52,64,67,71],1,.09);riser(.6,330,1320,.07);
    },
    warn(){note('warn');bell(hz(88),.14,.13);bell(hz(88),.18,.13,.15);},
    milestone(k){note('milestone'+k);const m=[76,79,81,83,86][k]||86;tune([m,m+7,m+12],.055,.2,.12);hit(.22+k*.04);},
    road(kind){note('road:'+kind);if(ROAD[kind])ROAD[kind]();},
    crash(){
      note('crash');quietUntil=performance.now()+1200;duck(0,1.5);
      tone(1760,.22,{type:'triangle',vol:.1,to:330});                 // the strike coming in
      if(live())play(kit.blast,{vol:.85,delay:.2});
    },
    splash(){note('splash');if(live())play(kit.splash,{vol:.55});},
    // only when the player's bet was lost
    lose(){note('lose');tone(392,.35,{type:'triangle',vol:.22,delay:1.5});tone(311,.7,{type:'triangle',vol:.22,delay:1.78});},
    finish(){
      note('finish');duck(.25,1.1);hit(.8);tune([76,79,83,88],.13,.22,.18);stab([64,67,71,76],1.5,.075,.5);bell(hz(88),1.4,.12,.5);
      for(let i=0;i<6;i++)tone(1568+((i*5)%7)*147,.3,{vol:.035,delay:1.1+i*.42});     // fireworks
    },
    phase(p){
      note('phase:'+p);lastT=0;
      if(p==='ready')riser(3.4,110,880,.06);
    },
    // called every frame: ticking seconds, sounds of the road, the engine
    update(dt){
      const s=run.state;since+=dt;
      if(s.phase==='betting'){const n=Math.ceil(s.left);
        if(n<=3&&n>0&&n!==lastTick){note('tick'+n);bell(hz(83+(3-n)*2),.16,.1+(3-n)*.02);}lastTick=n;}
      const driving=s.phase==='run'||s.phase==='finished';
      if(driving){
        // everything passed since the last frame (nothing old after a long pause)
        if(s.t-lastT<.5) for(const cue of Course.CUES) if(cue.t>lastT&&cue.t<=s.t) this.road(cue.kind);
        lastT=s.t;
      }
      if(!live()||since<.05)return;
      since=0;
      const t=ctx.currentTime;
      const speed=driving?clamp((Course.distance(s.t+.05)-Course.distance(s.t))/.05/20,0,1.2):0;
      const f=s.phase==='ready'?62+18*clamp((s.time-1.5)/1.9,0,1):70+speed*52;
      for(const v of engine.voices) v.o.frequency.setTargetAtTime(f*v.ratio,t,.18);
      const level=s.phase==='ready'?.03:driving&&performance.now()>quietUntil?.016+.022*Math.min(1,speed):0;
      engine.out.gain.setTargetAtTime(level,t,.12);
    },
    // what has been asked for, and the loudness right now (used by the automated tests)
    log(){return played.slice();},
    meter(){if(!meter)return {rms:0,peak:0};const a=new Float32Array(meter.fftSize);meter.getFloatTimeDomainData(a);
      return {rms:Math.sqrt(a.reduce((x,v)=>x+v*v,0)/a.length),peak:a.reduce((m,v)=>Math.max(m,Math.abs(v)),0)};},
    state(){return ctx?ctx.state:'none';}
  };
}
