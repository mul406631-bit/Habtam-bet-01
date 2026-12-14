// Race screen: countdown, race time, lap, standings and the winner.
function createHud(race,drones,cues={}){
  const $=id=>document.getElementById(id), st=race.state;
  const NAMES=DroneFactory.LOOKS.map(l=>l.name);
  const css=i=>'#'+DroneFactory.LOOKS[i].paint.toString(16).padStart(6,'0');
  const ink=i=>i===3?'#2a1600':'#fff';
  const set=(el,text)=>{if(el.textContent!==text) el.textContent=text;};
  const clock=s=>`${String(Math.floor(s/60)).padStart(2,'0')}:${String(Math.floor(s%60)).padStart(2,'0')}`;
  const chip=i=>`<b class="chip" style="--c:${css(i)};--t:${ink(i)}">${i+1}</b>`;
  const rows=[0,1,2,3].map(i=>{
    const li=document.createElement('li');
    li.innerHTML=`<em></em>${chip(i)}<span>${NAMES[i]}</span><small></small>`;
    $('rows').appendChild(li);return li;
  });
  const marks=[0,1,2,3].map(i=>{
    const m=document.createElement('b');m.className='chip';m.textContent=i+1;m.style.cssText=`--c:${css(i)};--t:${ink(i)}`;
    $('track').appendChild(m);return m;
  });
  let finalShown=false,toastAt=0,leader=0,claim=0,claimAt=0,calledAt=0;
  function onPhase(p){
    document.body.dataset.phase=p;
    if(p!=='race') $('callout').hidden=true;
    if(p==='ready'){finalShown=false;leader=claim=0;calledAt=-9;$('result').hidden=true;$('toast').hidden=true;$('count').hidden=true;}
    if(p==='betting'){$('result').hidden=true;}
  }
  function onCount(n){
    const el=$('count');el.textContent=n===0?'GO!':n;el.hidden=false;el.classList.remove('pop');void el.offsetWidth;el.classList.add('pop');
    el.classList.toggle('go',n===0);
  }
  function onWinner(n){
    const i=n-1,order=st.model.order;
    $('callout').hidden=true;
    const f=$('flash');f.classList.remove('go');void f.offsetWidth;f.classList.add('go');
    $('result').style.setProperty('--c',css(i));
    $('wintitle').innerHTML=`${chip(i)} DRONE ${n} WINS!`;
    $('podium').innerHTML=order.slice(0,3).map((num,place)=>`<li><em>${place+1}</em>${chip(num-1)}<span>${NAMES[num-1]}</span><small>${st.model.drones[num-1].finish.toFixed(2)} s</small></li>`).join('');
  }
  function update(){
    document.documentElement.style.setProperty('--fade',st.fade.toFixed(3));
    const racing=st.phase==='race',waiting=st.phase==='betting';
    if(waiting){
      set($('left'),clock(Math.ceil(st.left)));set($('waitlabel'),st.wait?'Next race in':'Race starts in');
      set($('time'),clock(API.config.raceSeconds));set($('lap'),`1/${race.LAPS}`);
      return;
    }
    const order=race.standings(),lead=order[0]-1;
    const done=st.model&&st.finished.length;
    set($('time'),clock(!st.model?0:done?st.model.winTime:st.simT));
    set($('lap'),`${race.lapOf(lead)}/${race.LAPS}`);
    order.forEach((num,place)=>{
      const i=num-1,row=rows[i];
      row.style.setProperty('--p',place);
      set(row.firstChild,String(place+1));
      const finished=st.finished.includes(num),gap=Math.max(0,st.s[lead]-st.s[i]);
      set(row.lastChild,!racing&&!finished?'':finished?'FINISH':place===0?'LEADER':gap<.5?'':`-${gap.toFixed(0)} m`);
    });
    // odd numbers ride above the line, even numbers below, and the leader is drawn on top
    marks.forEach((m,i)=>{m.style.left=(Math.max(0,Math.min(1,st.s[i]/race.D))*100).toFixed(2)+'%';m.style.zIndex=4-order.indexOf(i+1);});
    // the result opens after the finish has been seen, when the camera turns to the winner
    if(done&&$('result').hidden&&(!racing||st.simT>st.model.winTime+1.2)) $('result').hidden=false;
    if(racing){
      if(!$('count').hidden&&st.simT>1) $('count').hidden=true;
      if(!finalShown&&race.lapOf(lead)===race.LAPS){finalShown=true;$('toast').hidden=false;toastAt=st.simT;if(cues.finalLap) cues.finalLap();}
      // call out a new leader once it has held the place for a moment, not too often
      if(lead+1!==claim){claim=lead+1;claimAt=st.simT;}
      if(st.simT<3) leader=claim;
      else if(claim!==leader&&st.simT-claimAt>.8&&st.simT-calledAt>6.5&&!st.finished.length&&$('toast').hidden){
        leader=claim;calledAt=st.simT;
        $('callout').style.setProperty('--c',css(lead));
        $('callout').innerHTML=`${chip(lead)}<span>${NAMES[lead].toUpperCase()} TAKES THE LEAD!</span>`;
        $('callout').hidden=false;if(cues.lead) cues.lead(claim);
      }
      if(!$('callout').hidden&&(st.simT-calledAt>2||!$('toast').hidden||st.finished.length)) $('callout').hidden=true;
      if(!$('toast').hidden&&st.simT-toastAt>2.2) $('toast').hidden=true;
    } else if(st.phase==='celebration'){$('toast').hidden=true;$('count').hidden=true;}
  }
  onPhase(st.phase);
  return {onPhase,onCount,onWinner,update};
}
