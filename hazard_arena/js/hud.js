// What is written on the screen about the run: multiplier, waves, countdown and result.
function createHud(run){
  const $=id=>document.getElementById(id);
  const pad=n=>'00:'+String(Math.ceil(n)).padStart(2,'0');
  const waves=API.config.waves;
  $('bars').innerHTML='<i></i>'.repeat(waves);
  const bars=[...$('bars').children];
  const set=(el,text)=>{if(el.textContent!==text)el.textContent=text;};
  let timer=0,flashTimer=0;
  function show(el,html,cls,ms){el.innerHTML=html;el.className='';void el.offsetWidth;el.className='show '+(cls||'');if(ms){clearTimeout(el.t);el.t=setTimeout(()=>el.className='',ms);}}
  function results(){
    // WIN or LOSE says how the player did that round; rounds without a bet show their number
    $('hist').innerHTML=API.getHistory(6).map(h=>{
      const [kind,tag]=h.you==='win'?['up','WIN']:h.you==='lose'?['down','LOSE']:h.finished?['gold','FINISH']:['none','#'+h.round];
      return `<li class="${kind}"><em>${tag}</em><strong>${h.multiplier.toFixed(2)}x</strong></li>`;}).join('');
  }
  results();
  const on={
    phase(p){
      document.body.dataset.phase=p;
      if(p==='betting'||p==='ready'){$('result').className='';$('warn').className='';}
      if(p==='betting'){$('count').className='';results();}
    },
    count(n){show($('count'),n?String(n):'GO!','',900);},
    warn(i){show($('warn'),`<small>Wave ${i} / ${waves}</small>${Course.NAMES[i]}`,'',1700);},
    wave(){const m=$('multi');m.classList.remove('beat');void m.offsetWidth;m.classList.add('beat');},
    crashed(x){$('warn').className='';
      // the flash and the banner arrive with the blast
      clearTimeout(flashTimer);flashTimer=setTimeout(()=>show($('flash'),'','',700),200);
      clearTimeout(timer);timer=setTimeout(()=>{if(run.state.phase==='crashed')show($('result'),`<small>DESTROYED AT</small><strong>${x.toFixed(2)}x</strong>`,'lost');},700);
      results();},
    finished(x){$('warn').className='';show($('result'),`<small>FINISH!</small><strong>${x.toFixed(2)}x</strong>`,'won');results();}
  };
  function update(){
    const s=run.state,every=API.config.runSeconds/waves;
    set($('mult'),s.multiplier.toFixed(2)+'x');
    $('multi').classList.toggle('lost',s.phase==='crashed');
    // the box grows hotter as the multiplier climbs
    const heat=s.phase!=='run'&&s.phase!=='finished'?1:s.multiplier<2?1:s.multiplier<3.5?2:s.multiplier<5?3:s.multiplier<7.5?4:5;
    if($('multi').dataset.heat!==String(heat))$('multi').dataset.heat=heat;
    $('fade').style.opacity=run.fade().toFixed(3);
    if(s.phase==='betting'){set($('left'),pad(s.left));$('wait').classList.toggle('hurry',s.left<=3.5);}
    const next=Math.min(waves,s.wave+1);
    set($('etalabel'),s.phase==='finished'?'Course complete':s.phase==='crashed'?'Destroyed in wave':'Next Hazard In');
    set($('eta'),s.phase==='finished'?'✓':s.phase==='crashed'?String(next):pad(s.phase!=='run'?every:s.wave>=waves?0:Math.max(0,Math.min(every,(s.wave+1)*every-s.t)-1e-3)));
    $('next').classList.toggle('done',s.phase==='finished');
    set($('wavetext'),`Wave #${s.phase==='finished'?waves:next} / ${waves}`);
    bars.forEach((b,i)=>b.className=i<s.wave?'done':i===s.wave&&(s.phase==='run'||s.phase==='crashed')?(s.phase==='run'?'now':'hit'):'');
  }
  return {on,update,results};
}
