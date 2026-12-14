// All sound is synthesised with WebAudio, so there are no audio files to download.
// Phones only allow sound after the first touch, so the context starts then.
function createAudio(race,world){
  const KEY='mcr-muted';
  let ctx=null, master, meter, noise, engines=[], crowd, screech, muted=false;
  try{ muted=localStorage.getItem(KEY)==='1'; }catch(e){}
  let lastBeep=0, lastLamps=0, cheer=0, lastCorner=0;

  const gain=(v,to)=>{const g=ctx.createGain();g.gain.value=v;g.connect(to||master);return g;};
  const filter=(type,f,q,to)=>{const n=ctx.createBiquadFilter();n.type=type;n.frequency.value=f;n.Q.value=q;n.connect(to);return n;};
  const loop=to=>{const s=ctx.createBufferSource();s.buffer=noise;s.loop=true;s.connect(to);s.start(0,Math.random()*1.5);return s;};
  const glide=(param,value,t=.06)=>param.setTargetAtTime(value,ctx.currentTime,t);

  function build(){
    const AC=window.AudioContext||window.webkitAudioContext; if(!AC) return false;
    ctx=new AC();
    const limit=ctx.createDynamicsCompressor();limit.threshold.value=-12;limit.ratio.value=8;
    meter=ctx.createAnalyser();meter.fftSize=2048;limit.connect(meter);meter.connect(ctx.destination);
    master=ctx.createGain();master.gain.value=muted?0:.8;master.connect(limit);
    noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
    const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    // soft distortion gives the engines their growl
    const curve=new Float32Array(1024);for(let i=0;i<1024;i++){const x=i/511.5-1;curve[i]=Math.tanh(x*2.6);}
    engines=[0,1,2,3].map(i=>{
      const pan=ctx.createStereoPanner?ctx.createStereoPanner():null;
      const out=gain(0,pan||master); if(pan) pan.connect(master);
      const low=filter('lowpass',600,1.2,out), shaper=ctx.createWaveShaper();shaper.curve=curve;shaper.connect(low);
      const mix=ctx.createGain();mix.gain.value=.5;mix.connect(shaper);
      const oscs=[['sawtooth',1],['square',.5],['sawtooth',1.503]].map(([type,mul])=>{const o=ctx.createOscillator();o.type=type;o.frequency.value=50*mul;o.connect(mix);o.start();return {o,mul};});
      return {out,low,oscs,pan,detune:1+(i-1.5)*.025};
    });
    crowd=gain(0);loop(filter('bandpass',750,.6,crowd));
    const lfo=ctx.createOscillator(),depth=ctx.createGain();lfo.frequency.value=.45;depth.gain.value=.012;lfo.connect(depth);depth.connect(crowd.gain);lfo.start();
    screech=gain(0);loop(filter('bandpass',2300,9,screech));
    return true;
  }
  function unlock(){
    if(!ctx&&!build()) return;
    if(ctx.state==='suspended'&&!document.hidden) ctx.resume().catch(()=>{});
  }
  ['pointerdown','keydown','touchend'].forEach(e=>addEventListener(e,unlock,{passive:true}));
  document.addEventListener('visibilitychange',()=>{if(!ctx)return;document.hidden?ctx.suspend():ctx.resume().catch(()=>{});});

  function tone(freq,dur,{type='sine',vol=.25,delay=0,to=freq}={}){
    if(!ctx||ctx.state!=='running') return;
    const t=ctx.currentTime+delay,o=ctx.createOscillator(),g=gain(0);
    o.type=type;o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,to),t+dur);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.012);g.gain.exponentialRampToValueAtTime(.001,t+dur);
    o.connect(g);o.start(t);o.stop(t+dur+.05);o.onended=()=>g.disconnect();
  }
  function burst(freq,q,dur,vol,delay=0){
    if(!ctx||ctx.state!=='running') return;
    const t=ctx.currentTime+delay,g=gain(0),s=ctx.createBufferSource(),f=filter('bandpass',freq,q,g);
    s.buffer=noise;s.connect(f);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+Math.min(.2,dur*.2));g.gain.exponentialRampToValueAtTime(.001,t+dur);
    s.start(t,Math.random());s.stop(t+dur+.05);s.onended=()=>g.disconnect();
  }
  const api={
    unlock,
    get muted(){return muted;},
    toggle(){muted=!muted;try{localStorage.setItem(KEY,muted?'1':'0');}catch(e){}unlock();if(ctx)glide(master.gain,muted?0:.8,.02);return muted;},
    click(){tone(620,.07,{type:'triangle',vol:.12,to:900});},
    coin(){tone(988,.09,{type:'square',vol:.12});tone(1319,.28,{type:'square',vol:.12,delay:.08});},
    error(){tone(180,.22,{type:'square',vol:.14,to:120});},
    win(){[523,659,784,1047,784,1047].forEach((f,i)=>tone(f,i===5?.7:.17,{type:'triangle',vol:.34,delay:i*.13}));},
    lose(){tone(392,.28,{type:'triangle',vol:.24});tone(262,.6,{type:'triangle',vol:.24,delay:.26,to:230});},
    winner(){cheer=1;burst(1100,.5,3.2,.55);burst(2400,.8,2.4,.18,.1);},
    firework(){tone(110,.35,{type:'sine',vol:.22,to:40});burst(3200,.7,.5,.10,.03);},
    phase(p){
      if(p==='lights') lastLamps=0;
      if(p==='race'){tone(1245,.75,{type:'square',vol:.2});burst(900,.5,2.2,.3);}
      if(p==='betting') cheer=0;
    },
    update(dt,cam){
      const st=race.state;
      if(st.phase==='betting'){const n=Math.ceil(st.left);if(n<=5&&n>0&&n!==lastBeep)tone(740,.12,{type:'square',vol:.12});lastBeep=n;}
      if(st.phase==='lights'&&st.lamps>lastLamps){tone(440,.2,{type:'square',vol:.18});lastLamps=st.lamps;}
      if(!ctx||ctx.state!=='running') return;
      const fwd=V.norm(V.sub(cam.at,cam.eye)),right=V.norm(V.cross(fwd,[0,1,0]));
      engines.forEach((e,i)=>{
        const rel=V.sub(world.cars[i].pos,cam.eye),dist=V.len(rel)||1,speed=st.speed[i]||0;
        let rev=.1, vol=.022;
        if(st.phase==='lights'){rev=.22+.3*Math.max(0,Math.sin(st.time*(5.5+i)+i*2))*Math.min(1,st.time/1.5);vol=.07;}
        if(st.phase==='race'){const gear=speed/19;rev=speed<2?.15:.35+.6*(gear-Math.floor(gear))+Math.min(gear,5)*.03;vol=.16/(1+dist/22);}
        if(st.phase==='podium') vol=.008;
        const f=(46+rev*150)*e.detune*(st.phase==='race'?.55+.45*st.timeScale:1);
        e.oscs.forEach(({o,mul})=>glide(o.frequency,f*mul,.035));
        glide(e.low.frequency,320+rev*2300,.05);glide(e.out.gain,vol,.08);
        if(e.pan) glide(e.pan.pan,Math.max(-1,Math.min(1,V.dot(rel,right)/dist)),.08);
      });
      // tyres: at the launch and in the sharp corners
      let squeal=0;
      if(st.phase==='race'){
        if(st.simT<1.7) squeal=.13*(1-st.simT/1.7);
        const turn=Math.abs(race.pose(0,st.dist[0]).turn);if(turn>.55) lastCorner=Math.min(1,(turn-.55)*3);else lastCorner*=.9;
        squeal=Math.max(squeal,.035*lastCorner);
      }
      glide(screech.gain,squeal,.07);
      cheer=Math.max(0,cheer-dt*.25);
      glide(crowd.gain,(st.phase==='betting'?.04:st.phase==='lights'?.07:st.phase==='race'?.06:.09)+cheer*.12,.3);
    },
    // loudness right now, used by the automated test
    level(){if(!meter)return 0;const a=new Float32Array(meter.fftSize);meter.getFloatTimeDomainData(a);return Math.sqrt(a.reduce((s,v)=>s+v*v,0)/a.length);},
    state(){return ctx?ctx.state:'none';}
  };
  return api;
}
