// All sound is made in code with WebAudio, so there are no audio files to download.
// Phones only allow sound after the first touch, so everything starts then.
function createAudio(race,boats,fall){
  const saved=(k,d)=>{try{const v=localStorage.getItem(k);return v===null?d:v==='1';}catch(e){return d;}};
  const keep=(k,v)=>{try{localStorage.setItem(k,v?'1':'0');}catch(e){}};
  const on={all:!saved('rr-muted',false),sfx:saved('rr-sfx',true),music:saved('rr-music',true)};
  const LEVEL={master:.9,sfx:.9,music:.25};
  let ctx=null,master,sfx,music,meter,noise,notes=null,engines=[],beds={},timer=0;
  let cheer=0,rev=0,lastTick=0,beat=0,when=0,since=0;
  const live=()=>!!notes&&ctx.state==='running';
  const rnd=(a,b)=>a+Math.random()*(b-a);
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

  // ---------- sounds prepared once, as samples ----------
  function sample(seconds,fill){
    const rate=ctx.sampleRate,b=ctx.createBuffer(1,Math.ceil(seconds*rate),rate),d=b.getChannelData(0);
    fill(d,rate);
    let peak=0;for(const v of d)peak=Math.max(peak,Math.abs(v));
    if(peak>0)for(let i=0;i<d.length;i++)d[i]*=.9/peak;
    return b;
  }
  // plucked string, like a krar
  const pluck=f=>sample(1.1,(d,r)=>{
    const n=Math.round(r/f),line=new Float32Array(n);let prev=0;
    for(let i=0;i<n;i++){prev+=((Math.random()*2-1)-prev)*.55;line[i]=prev;}
    for(let i=0,p=0;i<d.length;i++){const q=(p+1)%n,v=line[p];line[p]=(v+line[q])*.4975;p=q;d[i]=v*Math.min(1,(d.length-i)/(r*.08));}});
  // drum: deep stroke and sharp slap
  const drum=(f,len,hiss,decay)=>sample(len,(d,r)=>{let ph=0,low=0;
    for(let i=0;i<d.length;i++){const t=i/r;ph+=6.283*f*(1+.8*Math.exp(-t*45))/r;const w=Math.random()*2-1;low+=(w-low)*.4;
      d[i]=(Math.sin(ph)*Math.exp(-t*decay)+(w-low)*hiss*Math.exp(-t*decay*3))*Math.min(1,t*900);}});
  const shaker=()=>sample(.07,(d,r)=>{let low=0;for(let i=0;i<d.length;i++){const t=i/r,w=Math.random()*2-1;low+=(w-low)*.55;
    d[i]=(w-low)*Math.exp(-t*70)*Math.min(1,t*500);}});

  // five-note scale in the spirit of Ethiopian tizita (C D E G A)
  const NOTES=[130.8,146.8,164.8,196,220,261.6,293.7,329.6,392,440,523.3,587.3];
  // an original four-bar tune in eighth notes; -1 is a rest
  const TUNE=[7,-1,8,9,-1,8,7,5, 6,-1,6,7,8,-1,-1,-1, 9,-1,10,11,-1,10,9,8, 7,8,7,-1,5,-1,-1,-1];
  const BASS=[0,3,4,0];

  function build(){
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return false;
    ctx=new AC();
    const limit=ctx.createDynamicsCompressor();limit.threshold.value=-10;limit.ratio.value=10;limit.attack.value=.004;
    meter=ctx.createAnalyser();meter.fftSize=2048;limit.connect(meter);meter.connect(ctx.destination);
    master=gain(on.all?LEVEL.master:0,limit);sfx=gain(on.sfx?LEVEL.sfx:0,master);music=gain(on.music?LEVEL.music:0,master);
    // prepared a moment later, so the first touch is answered at once
    setTimeout(prepare,30);
    return true;
  }
  function prepare(){
    noise=sample(3,d=>{for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;});
    // a looping bed of filtered noise
    const bed=(type,freq,q)=>{const g=gain(0,sfx),f=ctx.createBiquadFilter(),s=ctx.createBufferSource();f.type=type;f.frequency.value=freq;f.Q.value=q;
      s.buffer=noise;s.loop=true;s.connect(f);f.connect(g);s.start(0,Math.random()*2);return g;};
    const wobble=(param,rate,depth)=>{const o=ctx.createOscillator(),k=ctx.createGain();o.frequency.value=rate;k.gain.value=depth;o.connect(k);k.connect(param);o.start();};
    beds={water:bed('bandpass',1500,.5),lap:bed('lowpass',420,.7),fall:bed('lowpass',900,.4),crowd:bed('bandpass',520,.7),high:bed('bandpass',1500,1.1)};
    wobble(beds.lap.gain,.43,.006);wobble(beds.crowd.gain,.37,.006);wobble(beds.high.gain,.61,.003);
    // one engine per boat: a growling pair of oscillators, throbbing in time with the revs
    engines=[52,57,49,61].map(base=>{
      const a=ctx.createOscillator(),b=ctx.createOscillator(),throb=ctx.createOscillator(),depth=ctx.createGain();
      const filter=ctx.createBiquadFilter(),body=ctx.createGain(),side=ctx.createStereoPanner?ctx.createStereoPanner():null,out=gain(0,sfx);
      a.type='sawtooth';b.type='square';filter.type='lowpass';filter.Q.value=1.4;body.gain.value=.68;depth.gain.value=.32;
      const ha=gain(.62,filter),hb=gain(.34,filter);a.connect(ha);b.connect(hb);filter.connect(body);throb.connect(depth);depth.connect(body.gain);
      if(side){body.connect(side);side.connect(out);}else body.connect(out);
      a.frequency.value=base;b.frequency.value=base/2;throb.frequency.value=base/4;
      for(const o of [a,b,throb])o.start();
      return {base,a,b,throb,filter,side,out,dist:0};
    });
    notes={note:NOTES.map(pluck),low:drum(72,.4,.12,11),slap:drum(230,.14,.9,32),shake:shaker()};
    when=ctx.currentTime+.1;
    timer=setInterval(schedule,60);
  }
  function gain(v,to){const g=ctx.createGain();g.gain.value=v;g.connect(to);return g;}
  function play(b,{vol=.5,rate=1,delay=0,to=sfx,at}={}){
    if(!live())return;
    const s=ctx.createBufferSource(),g=gain(vol,to);
    s.buffer=b;s.playbackRate.value=rate;s.connect(g);s.start(at??ctx.currentTime+delay);
    s.onended=()=>g.disconnect();
  }
  function tone(freq,dur,{type='sine',vol=.25,delay=0,to=freq,trill=0,depth=0,hold=0}={}){
    if(!live())return;
    const t=ctx.currentTime+delay,o=ctx.createOscillator(),g=gain(0,sfx);let l,k;
    o.type=type;o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,to),t+dur);
    if(trill){l=ctx.createOscillator();k=ctx.createGain();l.frequency.value=trill;k.gain.value=depth;l.connect(k);k.connect(o.frequency);l.start(t);l.stop(t+dur+.05);}
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.012);if(hold)g.gain.setValueAtTime(vol,t+dur*hold);g.gain.exponentialRampToValueAtTime(.001,t+dur);
    o.connect(g);o.start(t);o.stop(t+dur+.05);o.onended=()=>g.disconnect();
  }
  function burst(freq,q,dur,vol,delay=0,to=freq){
    if(!live())return;
    const t=ctx.currentTime+delay,g=gain(0,sfx),s=ctx.createBufferSource(),f=ctx.createBiquadFilter();
    f.type='bandpass';f.frequency.setValueAtTime(freq,t);f.frequency.exponentialRampToValueAtTime(to,t+dur);f.Q.value=q;s.buffer=noise;s.connect(f);f.connect(g);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+Math.min(.18,dur*.2));g.gain.exponentialRampToValueAtTime(.001,t+dur);
    s.start(t,Math.random()*(3-Math.min(2.9,dur)));s.stop(t+dur+.05);s.onended=()=>g.disconnect();
  }

  // ---------- music: scheduled a little ahead of time ----------
  function schedule(){
    if(!live()||!on.music||!on.all)return;
    const phase=race.state.phase,racing=phase==='race';
    const step=racing?.145:.19;
    if(when<ctx.currentTime)when=ctx.currentTime+.05;
    while(when<ctx.currentTime+.3){
      const i=beat%TUNE.length,eight=i%8,bar=Math.floor(i/8);
      const put=(b,vol,rate=1)=>play(b,{vol,rate,to:music,at:when});
      if(phase!=='ready'){
        if(eight===0||eight===4||(racing&&eight===7))put(notes.low,.7);
        if(eight===2||eight===6)put(notes.slap,racing?.36:.24);
        put(notes.shake,eight%2?.16:.09);
        if(eight===0||eight===3||(racing&&eight===5))put(notes.note[BASS[bar]],racing?.34:.46,eight===3?1.5:1);
        // the race keeps mostly rhythm, so the engines can be heard
        if(!racing&&TUNE[i]>=0)put(notes.note[TUNE[i]],.5);
      }
      beat++;when+=step;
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
  // women's ululation (ililta), the sound of celebration
  const ililta=(delay,pitch)=>tone(pitch,1.1,{type:'triangle',vol:.07,delay,to:pitch*1.12,trill:11,depth:pitch*.09});
  const horn=(delay,len,chord,vol)=>{for(const f of chord)tone(f,len,{type:'sawtooth',vol,delay,hold:.8});};

  return {
    unlock,
    get muted(){return !on.all;},get effects(){return on.sfx;},get music(){return on.music;},
    toggle(){on.all=!on.all;keep('rr-muted',!on.all);unlock();apply();return !on.all;},
    set(kind,value){on[kind]=!!value;keep('rr-'+kind,on[kind]);unlock();apply();},
    // interface
    click(){tone(540,.06,{type:'triangle',vol:.14,to:860});},
    select(){tone(420,.1,{vol:.2,to:900});burst(2400,2,.12,.12,.03);},
    chip(){burst(4200,3,.05,.35);tone(1850,.07,{vol:.12});tone(2500,.09,{vol:.09,delay:.035});},
    coin(){[988,1319,1760].forEach((f,i)=>tone(f,.22,{type:'square',vol:.085,delay:i*.07}));},
    error(){tone(180,.22,{type:'square',vol:.14,to:120});},
    win(){[523,659,784,1047,784,1047].forEach((f,i)=>tone(f,i===5?.8:.17,{type:'triangle',vol:.3,delay:i*.13}));
      for(let i=0;i<16;i++)tone(rnd(1600,3200),.12,{vol:.07,delay:.35+i*.07+rnd(0,.04)});},
    lose(){tone(392,.28,{type:'triangle',vol:.22});tone(262,.65,{type:'triangle',vol:.22,delay:.26,to:225});},
    // race
    count(n){
      if(n){tone(494,.24,{type:'square',vol:.15});if(live())play(notes.low,{vol:.5});rev=1;return;}
      // go: horn, a wall of water and the crowd leaping up
      horn(0,.8,[392,494,587],.085);burst(1800,.5,1.2,.42,0,700);burst(240,1,.8,.5);cheer=.8;
    },
    lead(){burst(700,1.6,.5,.28,0,3200);tone(660,.12,{type:'triangle',vol:.18,delay:.06});tone(990,.2,{type:'triangle',vol:.18,delay:.17});},
    finalLap(){for(let i=0;i<3;i++){tone(1318,.55,{vol:.2,delay:i*.22});tone(2650,.35,{vol:.07,delay:i*.22});}cheer=Math.max(cheer,.5);},
    winner(){cheer=1;horn(0,.35,[466,554],.09);horn(.45,1,[466,554],.09);
      burst(900,.5,2.9,.55);burst(2300,.8,2.5,.2,.1);ililta(.5,880);ililta(.9,1046);ililta(1.7,988);},
    firework(){const d=rnd(0,.12);tone(120,.4,{vol:.22,to:38,delay:d});burst(3400,.7,.55,.11,d+.04);for(let i=0;i<5;i++)burst(rnd(2500,6000),4,.06,.07,d+.15+i*rnd(.04,.09));},
    phase(p){
      if(p==='betting')cheer=0;
      if(p!=='race')beat=0;
      if(p==='celebration'){[392,523,659,784].forEach((f,i)=>tone(f,i===3?.9:.2,{type:'triangle',vol:.2,delay:.2+i*.16}));ililta(1.8,932);}
    },
    // called every frame with the camera, for loudness, left / right and engine pitch
    update(dt,cam){
      const st=race.state;since+=dt;
      if(st.phase==='betting'){const n=Math.ceil(st.left);if(n<=5&&n>0&&n!==lastTick)tone(784,.1,{type:'square',vol:.09});lastTick=n;}
      cheer=Math.max(0,cheer-dt*.22);rev=Math.max(0,rev-dt*2.2);
      // sound settings change twenty times a second; more often would only cost battery
      if(!live()||since<.05)return;
      const step=since,t=ctx.currentTime;since=0;
      // the music steps back during the race, so the boats lead
      if(on.music) music.gain.setTargetAtTime(LEVEL.music*(st.phase==='race'?.55:1),t,.4);
      const fwd=V.norm(V.sub(cam.at,cam.eye)),right=V.norm(V.cross(fwd,[0,1,0]));
      const slow=st.phase==='race'?.55+.45*st.timeScale:1;
      let nearest=1e9,fastest=0;
      engines.forEach((e,i)=>{
        const rel=V.sub(boats[i].pos,cam.eye),d=V.len(rel)||1,gone=boats[i].items[0].hidden;
        // approaching boats sound a little higher, leaving ones lower
        const closing=e.dist?clamp((e.dist-d)/Math.max(step,.05),-40,40):0;e.dist=d;
        const revs=st.phase==='race'?clamp(st.speed[i]/38,0,1.25):st.phase==='betting'?.36:st.phase==='ready'?.08+rev*.7:.07;
        const f=e.base*(1+revs*1.9)*(1+closing*.0022)*slow;
        e.a.frequency.setTargetAtTime(f,t,.09);e.b.frequency.setTargetAtTime(f/2,t,.09);e.throb.frequency.setTargetAtTime(f/4,t,.09);
        e.filter.frequency.setTargetAtTime(f*(4+revs*5),t,.09);
        const level={betting:.07,ready:.09,race:.14,celebration:.045}[st.phase]*(gone?0:Math.min(1,13/(d+3)))*(1-st.fade);
        e.out.gain.setTargetAtTime(level,t,.08);
        if(e.side)e.side.pan.setTargetAtTime(clamp(V.dot(rel,right)/d*.85,-1,1),t,.08);
        if(!gone){nearest=Math.min(nearest,d);fastest=Math.max(fastest,revs);}
      });
      const close=Math.min(1,16/Math.max(8,nearest));
      const set=(g,v)=>g.gain.setTargetAtTime(v,t,.25);
      set(beds.water,.025+close*fastest*.11);
      set(beds.lap,.055);
      set(beds.fall,.1*Math.min(1,45/Math.max(20,Math.hypot(cam.eye[0]-fall.x,cam.eye[2]-(fall.z0+fall.z1)/2))));
      // the crowd is loudest near the grandstand and as the boats reach the line
      const stand=Math.hypot(cam.eye[0]-clamp(cam.eye[0],-62,108),cam.eye[2]+40);
      const line=st.phase==='race'&&st.model?RaceModel.ease(st.model.winTime-6,st.model.winTime,st.simT):0;
      const base=({betting:.055,ready:.07,race:.045,celebration:.08}[st.phase])*(.55+.45*Math.min(1,30/Math.max(10,stand)))+line*.07;
      set(beds.crowd,base+cheer*.12);set(beds.high,base*.35+cheer*.08+line*.025);
    },
    // loudness right now (used by the automated test)
    meter(){if(!meter)return {rms:0,peak:0};const a=new Float32Array(meter.fftSize);meter.getFloatTimeDomainData(a);
      return {rms:Math.sqrt(a.reduce((s,v)=>s+v*v,0)/a.length),peak:a.reduce((m,v)=>Math.max(m,Math.abs(v)),0)};},
    state(){return ctx?ctx.state:'none';}
  };
}
