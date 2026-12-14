// All sound and music are made in code with WebAudio, so there are no audio files to download.
// The music builds with the round: a groove while betting, tension in the last seconds, a drop
// at the start, a new layer on every lap, a drum roll into the finish and a celebration.
// Everything is built from clean tones and very short drum hits: no background hiss or buzz.
// Phones only allow sound after the first touch, so everything starts then.
function createAudio(race){
  const saved=(k,d)=>{try{const v=localStorage.getItem(k);return v===null?d:v==='1';}catch(e){return d;}};
  const keep=(k,v)=>{try{localStorage.setItem(k,v?'1':'0');}catch(e){}};
  const on={all:!saved('da-muted',false),sfx:saved('da-sfx',true),music:saved('da-music',true)};
  const LEVEL={master:.58,sfx:.8,music:.55};
  let ctx=null,master,sfx,music,cut,pump,echo,meter,kit=null,flight=null,timer=0;
  let lastTick=0,beat=0,when=0,since=0,sparkleAt=0,mode='betting';
  const live=()=>!!kit&&ctx.state==='running';
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const hz=m=>440*Math.pow(2,(m-69)/12), TAU=Math.PI*2;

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
  const bassNote=synth(.34,7,5,[1,.65,.4,.24,.14]);
  const pluckNote=synth(.5,8,3,[1,.5,.3,.14]);
  const leadNote=synth(.55,4.5,1.2,[1,.42,.3,.12],.004);
  // chord held under a bar
  const chord=notes=>sample(1.8,(d,r)=>{for(const m of notes)for(const df of [.997,1.003]){const step=TAU*hz(m)*df/r;
    for(let i=0;i<d.length;i++){const t=i/r;d[i]+=(Math.sin(step*i)+.22*Math.sin(2*step*i))*Math.min(1,t*9)*Math.exp(-t*1.5);}}},TUNED);
  // drums
  const kick=()=>sample(.36,(d,r)=>{let ph=0;for(let i=0;i<d.length;i++){const t=i/r;ph+=TAU*(58+120*Math.exp(-t*34))/r;
    d[i]=Math.tanh(1.7*Math.sin(ph))*Math.exp(-t*11);}});
  const hiss=(len,decay,smooth)=>sample(len,(d,r)=>{let low=0;for(let i=0;i<d.length;i++){const t=i/r,w=Math.random()*2-1;low+=(w-low)*smooth;d[i]=(w-low)*Math.exp(-t*decay);}});
  const clap=()=>sample(.22,(d,r)=>{let a=0,b=0;for(let i=0;i<d.length;i++){const t=i/r,w=Math.random()*2-1;a+=(w-a)*.45;b+=(a-b)*.14;
    const hit=t<.03?Math.exp(-((t%.01)*420)):Math.exp(-(t-.03)*28);d[i]=(a-b)*hit;}});
  const snare=()=>sample(.16,(d,r)=>{let a=0,b=0;for(let i=0;i<d.length;i++){const t=i/r,w=Math.random()*2-1;a+=(w-a)*.5;b+=(a-b)*.12;
    d[i]=(a-b)*Math.exp(-t*34)+.7*Math.sin(TAU*196*t)*Math.exp(-t*30);}});
  // the deep hit under the start and the winner
  const boom=()=>sample(1.2,(d,r)=>{let ph=0;for(let i=0;i<d.length;i++){const t=i/r;ph+=TAU*(52+90*Math.exp(-t*12))/r;
    d[i]=Math.tanh(1.5*Math.sin(ph))*Math.exp(-t*3.2);}});

  // an original chord round in A minor (five-note scale): Am, F, C, G
  const CHORDS=[{root:45,triad:[57,60,64]},{root:41,triad:[57,60,65]},{root:48,triad:[55,60,64]},{root:43,triad:[55,59,62]}];
  // the hook, four bars of sixteen steps: [step, note]
  const HOOK=[[0,76],[3,79],[6,76],[8,74],[11,72],[12,74],  [16,72],[19,69],[22,72],[24,74],[28,76],
    [32,79],[35,81],[38,79],[40,76],[43,79],[44,76],  [48,74],[51,76],[54,74],[56,72],[60,74],[62,76]];
  const TEMPO={betting:112,ready:112,race:136,celebration:122};

  function build(){
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return false;
    ctx=new AC();
    const limit=ctx.createDynamicsCompressor();limit.threshold.value=-9;limit.knee.value=8;limit.ratio.value=6;limit.attack.value=.004;limit.release.value=.18;
    meter=ctx.createAnalyser();meter.fftSize=2048;limit.connect(meter);meter.connect(ctx.destination);
    master=gain(on.all?LEVEL.master:0,limit);sfx=gain(on.sfx?LEVEL.sfx:0,master);music=gain(on.music?LEVEL.music:0,master);
    // cut: silences the music for a breath at the big moments; pump: ducks bass and chords under each kick
    cut=gain(1,music);pump=gain(1,cut);
    // an echo that gives the melody room
    const delay=ctx.createDelay(1),soft=ctx.createBiquadFilter(),again=gain(.32,delay),send=gain(.35,delay),wet=gain(.8,cut);
    delay.delayTime.value=.33;soft.type='lowpass';soft.frequency.value=2600;delay.connect(soft);soft.connect(again);soft.connect(wet);
    echo=gain(1,cut);echo.connect(send);
    // prepared a moment later, so the first touch is answered at once
    setTimeout(prepare,30);
    return true;
  }
  function prepare(){
    // the flight of the drones: one smooth hum that rises with their speed
    const out=gain(0,sfx),filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=700;filter.Q.value=.5;filter.connect(out);
    const voices=[['sine',1,.7],['sine',1.5,.18],['triangle',2,.16]].map(([type,ratio,level])=>{
      const o=ctx.createOscillator();o.type=type;o.frequency.value=160*ratio;o.connect(gain(level,filter));o.start();return {o,ratio};});
    flight={out,voices};
    // one instrument at a time, in short turns, so the picture never freezes
    const made={bass:{},pluck:{},lead:{},pad:[]},jobs=[];
    const bank=(name,make,list)=>new Set(list).forEach(m=>jobs.push(()=>made[name][m]=make(m)));
    bank('bass',bassNote,CHORDS.flatMap(c=>[c.root,c.root+12]));
    bank('pluck',pluckNote,CHORDS.flatMap(c=>[...c.triad,c.triad[0]+12].map(m=>m+12)));
    bank('lead',leadNote,HOOK.map(h=>h[1]));
    CHORDS.forEach((c,i)=>jobs.push(()=>made.pad[i]=chord(c.triad)));
    Object.entries({kick,clap,snare,boom,hat:()=>hiss(.05,95,.62),open:()=>hiss(.16,26,.62)}).forEach(([name,make])=>jobs.push(()=>made[name]=make()));
    (function work(){const t0=performance.now();
      while(jobs.length&&performance.now()-t0<12) jobs.shift()();
      if(jobs.length){setTimeout(work,8);return;}
      kit=made;when=ctx.currentTime+.1;timer=setInterval(schedule,50);})();
  }
  function gain(v,to){const g=ctx.createGain();g.gain.value=v;g.connect(to);return g;}
  function play(b,{vol=.5,rate=1,to=sfx,at,pan=0}={}){
    if(!live())return;
    const s=ctx.createBufferSource(),g=ctx.createGain();g.gain.value=vol;
    let p=null;if(pan&&ctx.createStereoPanner){p=ctx.createStereoPanner();p.pan.value=pan;g.connect(p);p.connect(to);}else g.connect(to);
    s.buffer=b;s.playbackRate.value=rate;s.connect(g);s.start(at??ctx.currentTime);
    s.onended=()=>{g.disconnect();if(p)p.disconnect();};
  }
  // one smooth note that fades in quickly and dies away
  function tone(freq,dur,{type='sine',vol=.2,delay=0,to=freq,attack=.012,swell=false,out=sfx}={}){
    if(!live())return;
    const t=ctx.currentTime+delay,o=ctx.createOscillator(),g=gain(0,out);
    o.type=type;o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,to),t+dur);
    g.gain.setValueAtTime(0,t);
    if(swell){g.gain.linearRampToValueAtTime(vol,t+dur*.96);g.gain.linearRampToValueAtTime(0,t+dur);}
    else{g.gain.linearRampToValueAtTime(vol,t+attack);g.gain.exponentialRampToValueAtTime(.0005,t+dur);}
    o.connect(g);o.start(t);o.stop(t+dur+.02);o.onended=()=>g.disconnect();
  }
  // a clear bell: the note and a soft octave above it
  function bell(freq,dur,vol,delay=0){tone(freq,dur,{vol,delay});tone(freq*2,dur*.6,{vol:vol*.25,delay});}
  const tune=(list,gap,dur,vol)=>list.forEach((f,i)=>bell(f,i===list.length-1?dur*2.6:dur,vol,i*gap));
  // a bright chord stab, a deep hit, and a tone that climbs
  const stab=(notes,dur,vol,delay=0)=>notes.forEach(m=>{tone(hz(m),dur,{type:'triangle',vol,delay});tone(hz(m+12),dur*.7,{vol:vol*.4,delay});});
  const hit=vol=>{if(live())play(kit.boom,{vol});};
  const riser=(dur,from,to,vol)=>{tone(from,dur,{type:'triangle',vol,to,swell:true});tone(from*1.5,dur,{vol:vol*.5,to:to*1.5,swell:true});};
  // a breath of silence in the music
  function hush(seconds){if(!live())return;const t=ctx.currentTime;cut.gain.cancelScheduledValues(t);cut.gain.setValueAtTime(cut.gain.value,t);
    cut.gain.linearRampToValueAtTime(0,t+.04);cut.gain.setValueAtTime(0,t+seconds);cut.gain.linearRampToValueAtTime(1,t+seconds+.1);}

  // ---------- music: sixteen steps to the bar, scheduled a little ahead of time ----------
  // what the music should be doing now
  function scene(){
    const st=race.state;
    if(st.phase==='race'){
      if(st.finished.length) return {name:'celebration',lap:3,close:0};
      const left=st.model.winTime-st.simT,lap=race.lapOf(race.standings()[0]-1);
      return {name:'race',lap,close:left<8?clamp(1-left/8,.01,1):0};
    }
    if(st.phase==='betting') return {name:'betting',lap:0,close:st.left<=5?clamp(1-st.left/5,.01,1):0};
    return {name:st.phase,lap:0,close:0};
  }
  function schedule(){
    if(!live()||!on.music||!on.all)return;
    const now=scene();
    if(now.name!==mode){mode=now.name;beat=0;}   // every part starts on the first beat
    const step=60/TEMPO[now.name]/4;
    if(when<ctx.currentTime)when=ctx.currentTime+.05;
    while(when<ctx.currentTime+.25){sixteenth(now,beat%16,Math.floor(beat/16),step);beat++;when+=step;}
  }
  function sixteenth({name,lap,close},n,bar,step){
    const at=when,c=CHORDS[bar%4];
    // in the last lap everything moves up two semitones
    const up=name==='race'&&lap>=3?Math.pow(2,2/12):1;
    // each lap of the race is played a step stronger than the one before
    const power=name==='race'?[.95,1,1.08][Math.min(3,lap)-1]:1;
    const put=(b,vol,{to=cut,rate=1,pan=0}={})=>play(b,{vol:vol*power,rate,to,at,pan});
    const bass=(m,vol)=>put(kit.bass[m],vol,{to:pump,rate:up});
    const arp=(vol,i)=>{const notes=[...c.triad,c.triad[0]+12];put(kit.pluck[notes[i%4]+12],vol,{to:echo,rate:up,pan:i%2?.45:-.45});};
    const hook=vol=>{const i=(bar%4)*16+n;for(const [s,m] of HOOK)if(s===i)put(kit.lead[m],vol,{to:echo,rate:up});};
    const drum=vol=>{put(kit.kick,vol);pump.gain.setValueAtTime(.4,at);pump.gain.linearRampToValueAtTime(1,at+step*3);};
    const pad=vol=>{if(n===0)put(kit.pad[bar%4],vol,{to:pump,rate:up});};
    if(name==='betting'){
      // a confident groove that invites the next bet
      pad(.3);
      if(n%4===0)drum(.5);
      if(n%4===2)put(kit.hat,.16);
      if(n===4||n===12)put(kit.clap,.22);
      if([0,3,6,8,11,14].includes(n))bass(n===6||n===14?c.root+12:c.root,.34);
      if(bar%2){if(n%2===0)arp(.15,n/2);} else if(!close)hook(.17);
      // the last seconds: a drum roll that thickens
      if(close&&(close>.6||n%2===0))put(kit.snare,.08+close*.24);
    } else if(name==='ready'){
      if(n===0||n===3)drum(n?.35:.6);          // a heartbeat before the start
      pad(.22);
    } else if(name==='race'){
      pad(lap>=2?.26:.2);
      if(n%4===0)drum(.68);
      if(n===4||n===12)put(kit.clap,.34);
      // a galloping bass line
      if(n%4>=2)bass(n%8===7?c.root+12:c.root,.4);
      if(n%4===2)put(kit.open,.15+lap*.02);
      else if(lap>=2&&(lap>=3||n%2===0))put(kit.hat,n%2?.08:.12);
      // a rising figure from the start, twice as busy from the second lap
      if(lap>=2)arp(lap>=3?.13:.16,n); else if(n%2===0)arp(.13,n/2);
      if(lap>=3)hook(.24);
      if(close&&(close>.55||n%2===0))put(kit.snare,.07+close*.26);
    } else {
      // celebration: bright and open
      pad(.36);
      if(n%4===0)drum(.55);
      if(n===4||n===12)put(kit.clap,.32);
      if(n%4===2)put(kit.open,.14);
      if([0,6,8,14].includes(n))bass(c.root,.36);
      if(n%2===0)arp(.13,n/2);
      hook(.25);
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

  return {
    unlock,
    get muted(){return !on.all;},get effects(){return on.sfx;},get music(){return on.music;},
    toggle(){on.all=!on.all;keep('da-muted',!on.all);unlock();apply();return !on.all;},
    set(kind,value){on[kind]=!!value;keep('da-'+kind,on[kind]);unlock();apply();},
    // interface
    click(){tone(660,.07,{vol:.08,to:990});},
    select(){bell(659,.16,.12);bell(988,.25,.12,.06);},
    chip(){tone(1175,.08,{vol:.1,to:1319});},
    // the bet is on: a quick climb and a shine
    coin(){hit(.3);tune([880,1109,1319,1760],.065,.16,.12);},
    error(){tone(233,.25,{type:'triangle',vol:.16,to:185});},
    // only for a winning bet
    win(){hit(.35);tune([659,784,880,1047,1319],.11,.24,.17);stab([69,72,76],.9,.07,.55);
      for(let i=0;i<10;i++)tone(1760+i*117,.1,{vol:.04,delay:.7+i*.06});},
    lose(){tone(392,.35,{type:'triangle',vol:.14});tone(311,.7,{type:'triangle',vol:.14,delay:.28});},
    // race
    count(n){
      if(n){const m={3:69,2:72,1:76}[n]||69;hit(.45);bell(hz(m),.4,.22);stab([m-12],.35,.1);return;}
      // go: the drop
      hit(.75);bell(hz(81),.9,.2);stab([57,64,69,72],1,.09);riser(.5,330,1320,.07);
    },
    lead(){stab([69,76,81],.28,.09);bell(hz(88),.3,.08,.12);},
    finalLap(){riser(1,440,1760,.09);for(let i=0;i<3;i++)bell(1319,.4,.16,i*.2);hit(.4);},
    winner(){hush(.7);hit(.8);tune([880,1109,1319],.14,.22,.16);stab([57,61,64,69,73],1.5,.075,.42);bell(1760,1.4,.12,.42);},
    // fireworks: a faint sparkle now and then
    firework(){
      if(!live()||ctx.currentTime-sparkleAt<.9)return;sparkleAt=ctx.currentTime;
      [2093,1760,2349].forEach((f,i)=>tone(f,.3,{vol:.03,delay:.05+i*.08}));
    },
    phase(p){
      // as the countdown begins, a climbing tone leads into the start
      if(p==='ready')riser(3.6,110,880,.06);
    },
    // called every frame, for the ticking seconds and the sound of the flight
    update(dt){
      const st=race.state;since+=dt;
      if(st.phase==='betting'){const n=Math.ceil(st.left);
        if(n<=5&&n>0&&n!==lastTick){const f=hz(76+(5-n)*2);bell(f,.18,.11+(5-n)*.015);if(n===5)riser(4.9,165,660,.045);}lastTick=n;}
      // sound settings change twenty times a second; more often would only cost battery
      if(!live()||since<.05)return;
      const t=ctx.currentTime;since=0;
      const speed=st.phase==='race'?clamp(st.speed.reduce((a,b)=>a+b,0)/4/28,0,1.2):0;
      const slow=st.phase==='race'?.7+.3*st.timeScale:1;
      const f=160*(1+speed*.6)*slow;
      for(const v of flight.voices) v.o.frequency.setTargetAtTime(f*v.ratio,t,.2);
      const level=(st.phase==='race'?.014+.026*Math.min(1,speed):st.phase==='ready'?.016:0)*(1-st.fade);
      flight.out.gain.setTargetAtTime(level,t,.15);
    },
    // loudness right now (used by the automated test)
    meter(){if(!meter)return {rms:0,peak:0};const a=new Float32Array(meter.fftSize);meter.getFloatTimeDomainData(a);
      return {rms:Math.sqrt(a.reduce((s,v)=>s+v*v,0)/a.length),peak:a.reduce((m,v)=>Math.max(m,Math.abs(v)),0)};},
    state(){return ctx?ctx.state:'none';}
  };
}
