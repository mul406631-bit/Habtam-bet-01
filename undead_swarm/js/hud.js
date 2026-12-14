// The labels over the picture: wave, multiplier, lives, ammunition, warnings and the result.
// They only show what they are told.
function createHud(){
  const $=id=>document.getElementById(id);
  const heart='<svg viewBox="0 0 32 29" aria-hidden="true"><path d="M16 28C6 20 1 15 1 8.8 1 4.2 4.6 1 8.7 1c3 0 5.700 1.700 7.300 4.300C17.6 2.700 20.300 1 23.3 1 27.400 1 31 4.2 31 8.800 31 15 26 20 16 28z"/></svg>';
  const clock=s=>{s=Math.ceil(s);return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');};
  const shown={};
  const put=(id,v)=>{if(shown[id]!==v){shown[id]=v;$(id).textContent=v;}};
  const restart=(el,name)=>{el.classList.remove(name);void el.offsetWidth;el.classList.add(name);};
  let total=0;

  function lives(n,of){
    if(of!==total){total=of;$('hearts').innerHTML=heart.repeat(of);shown.lives=null;}
    if(shown.lives===n)return;
    const before=shown.lives;shown.lives=n;
    [...$('hearts').children].forEach((h,i)=>{h.classList.toggle('lost',i>=n);if(before!=null&&i>=n&&i<before)restart(h,'breaking');});
    $('lives').classList.toggle('last',n===1);$('hearts').setAttribute('aria-label',n+' of '+of+' lives');
  }
  function ammo(n,of,reloading){
    put('rounds',String(n));put('magazine','/ '+of);
    $('ammo').classList.toggle('low',n<=7&&!reloading);$('ammo').classList.toggle('reloading',reloading);
    put('reloadText',reloading?'RELOADING':'RELOAD');
  }
  function betting(left){const t=Math.ceil(Math.max(0,left));put('left',clock(t));$('wait').classList.toggle('hurry',left<=3.5);}
  function wave(n,left){put('waveNo','#'+Math.max(1,n));put('waveTime',clock(left));}
  function multiplier(m,phase){
    const before=shown.mult;put('mult',m.toFixed(2)+'x');
    $('multbar').style.width=Math.min(100,m*10)+'%';
    $('multibox').classList.toggle('over',m>=2);
    $('multibox').classList.toggle('lost',phase==='overrun');
    put('multNote',phase==='overrun'?'Overrun':phase==='survived'?'Survived!':phase==='run'?'Cash out any time':'Starts at 1.00x');
    if(before!==shown.mult&&phase==='run')restart($('mult'),'bump');
  }
  function recent(list){
    $('recentList').innerHTML=list.map(({multiplier:m,you})=>'<li class="'+(m<1?'bad':m<3?'fair':'great')+'">'+(+m).toFixed(2)+'x'
      +'<em class="'+(you||'')+'">'+(you==='win'?'WIN':you==='lose'?'LOSE':'–')+'</em></li>').join('');
  }
  function banner(text,kind=''){const b=$('banner');b.textContent=text;b.className=kind;restart(b,'show');}

  // a shout for several kills close together
  function streak(text,kind=''){const e=$('streak');e.textContent=text;e.className=kind;restart(e,'show');}
  // the multiplier passes a mark: the box flashes
  const marked=()=>restart($('multibox'),'mflash');
  // takes the big words away
  const hush=()=>{$('banner').className='';$('streak').className='';};
  // little words that rise from where a shot landed
  const pops=Array.from({length:8},()=>{const e=document.createElement('div');e.className='pop';$('pops').appendChild(e);return e;});let popAt=0;
  function pop(x,y,text,kind){const e=pops[popAt++%pops.length];e.textContent=text;e.className='pop '+kind;e.style.left=x+'px';e.style.top=y+'px';restart(e,'show');}
  // warnings over the zombies that are about to strike: the ring closes as the blow comes
  const marks=Array.from({length:5},()=>{const e=document.createElement('div');e.className='mark';e.innerHTML='<svg viewBox="-22 -22 44 44"><circle class="base" r="17"/><circle class="ring" r="17" transform="rotate(-90)"/><path d="M-3-10h6l-1.500 12h-3z"/><circle class="dot" cy="8" r="2.800"/></svg>';$('marks').appendChild(e);return e;});
  function warnings(list){
    marks.forEach((e,i)=>{const w=list[i];e.hidden=!w;if(!w)return;e.style.left=w.x+'px';e.style.top=w.y+'px';
      e.querySelector('.ring').style.strokeDashoffset=String(106.8*(1-w.ready));e.classList.toggle('now',w.ready>.65);});
  }
  // claw marks on the side the blow came from
  function struck(side){
    const c=$('claws');c.style.left=(50+side*24)+'%';c.style.transform='translate(-50%,-50%) scaleX('+(side<0?-1:1)+') rotate('+(Math.random()*16-8)+'deg)';
    restart(c,'show');restart($('blood'),'show');
  }
  const cash=x=>x.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  const TITLE={survived:'YOU SURVIVED',overrun:'OVERRUN'},NAME={red:'Red',blue:'Blue'};
  // r = {status:'overrun'|'survived', multiplier, staked, paid, bets (from the server), wave, seconds}
  function result(r,currency){
    $('resultTitle').textContent=TITLE[r.status]||'OVERRUN';$('result').className=r.status;
    const net=Math.round((r.paid-r.staked)*100)/100;
    if(r.bets.length){
      $('resultMult').textContent=cash(r.paid)+' '+currency;
      $('resultNote').textContent='Bet '+cash(r.staked)+' · '+(net>0?'you won '+cash(net):net<0?'you lost '+cash(-net):'you got your bet back');
    } else {$('resultMult').textContent=r.multiplier.toFixed(2)+'x';$('resultNote').textContent='No bet this round';}
    $('resultBets').innerHTML=r.bets.map(b=>'<li class="'+b.status+'">'+NAME[b.side]+' '+cash(b.amount)+(b.status==='won'?' → '+cash(b.payout)+' at '+b.cashedAt.toFixed(2)+'x':' · lost')+'</li>').join('');
    const stats=[['Multiplier',r.multiplier.toFixed(2)+'x'],['Wave',r.wave],['Time',clock(r.seconds)]];
    $('stats').innerHTML=stats.map(([k,v])=>'<div><span>'+k+'</span><b>'+v+'</b></div>').join('');
  }
  // the two round buttons; `toggle` is also used by the settings window
  function soundButtons(sound){
    const shows={};
    const toggle=key=>{sound.unlock();sound.set(key,!sound.on[key]);shows[key]();};
    for(const [id,key] of [['sfxBtn','sfx'],['musicBtn','music']]){
      const b=$(id),show=shows[key]=()=>{b.classList.toggle('off',!sound.on[key]);b.setAttribute('aria-pressed',String(sound.on[key]));};
      show();b.addEventListener('click',()=>toggle(key));
    }
    return {toggle};
  }
  return {lives,ammo,wave,betting,multiplier,recent,banner,streak,marked,hush,pop,warnings,struck,result,soundButtons};
}
