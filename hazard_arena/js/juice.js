// Special effects drawn over the screen: coins flying to the balance, the amount won floating
// up, bursts when the multiplier passes a mark, speed lines, confetti and the red edge of a blast.
// They only decorate what has already happened.
function createJuice(){
  const $=id=>document.getElementById(id);
  const canvas=$('juice'),g=canvas.getContext('2d');
  const calm=matchMedia('(prefers-reduced-motion: reduce)');
  let parts=[],speed=0,dirty=false,clock=0;
  const rnd=(a=0,b=1)=>a+Math.random()*(b-a);
  const unit=()=>Math.min(canvas.clientWidth/1672,canvas.clientHeight/941);

  // the middle of an element, in the picture's own directions (also when the page is turned sideways)
  function middle(el){
    const r=el.getBoundingClientRect(),c=canvas.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
    const turned=canvas.clientWidth>canvas.clientHeight&&c.width<c.height;
    return turned?[y-c.top,c.right-x]:[x-c.left,y-c.top];
  }
  const add=p=>{if(parts.length<420)parts.push({age:0,wait:0,...p});};

  // coins leap from a bet panel and fly into the balance; the amount floats up
  function win(el,text,multiplier){
    const from=middle(el),to=middle($('balance').querySelector('svg')),u=unit();
    add({kind:'text',x:from[0],y:from[1]-140*u,text,life:1.5});
    const b=$('balance');b.classList.remove('glow');void b.offsetWidth;b.classList.add('glow');
    if(calm.matches) return;
    const n=Math.min(36,12+Math.round(multiplier*4));
    for(let i=0;i<n;i++){
      const x=from[0]+rnd(-150,150)*u,y=from[1]+rnd(-130,-70)*u;
      add({kind:'coin',x0:x,y0:y,cx:x+rnd(-260,260)*u,cy:y-rnd(120,420)*u,x1:to[0],y1:to[1],r:rnd(13,23)*u,spin:rnd(5,12),life:rnd(.75,1.05),wait:i*.018});
    }
  }
  // a ring and sparks around the multiplier
  function milestone(k){
    const at=middle($('multi')),u=unit(),colour=['#8dff4a','#e8ff4a','#ffd62e','#ff9a1e','#ff4ad0'][k]||'#ff4ad0';
    add({kind:'ring',x:at[0],y:at[1],colour,life:.7});
    if(calm.matches) return;
    for(let i=0;i<18+k*4;i++){const a=rnd(0,Math.PI*2),v=rnd(220,620)*u;
      add({kind:'spark',x:at[0],y:at[1],vx:Math.cos(a)*v,vy:Math.sin(a)*v,colour,life:rnd(.35,.75)});}
  }
  function confetti(){
    if(calm.matches) return;
    const w=canvas.clientWidth,u=unit(),colours=['#ff3a2a','#ffd62e','#2a8cff','#4dff3a','#ff4ad0','#fff'];
    for(let i=0;i<170;i++)add({kind:'paper',x:rnd(0,w),y:rnd(-80,-10)*u,vx:rnd(-80,80)*u,vy:rnd(180,420)*u,
      size:rnd(10,22)*u,colour:colours[i%colours.length],spin:rnd(3,11),life:rnd(2.4,3.6),wait:rnd(0,1.1)});
  }
  function crash(){const v=$('vignette');v.classList.remove('show');void v.offsetWidth;v.classList.add('show');}
  function clear(){parts=[];speed=0;}

  function draw(p,k){
    const u=unit();
    if(p.kind==='coin'){
      const e=k*k*(3-2*k),a=1-e;
      const x=a*a*p.x0+2*a*e*p.cx+e*e*p.x1,y=a*a*p.y0+2*a*e*p.cy+e*e*p.y1,wide=Math.max(.15,Math.abs(Math.cos(p.age*p.spin)));
      g.save();g.translate(x,y);g.scale(wide,1);
      g.fillStyle='#8a4b00';g.beginPath();g.arc(0,0,p.r,0,7);g.fill();
      g.fillStyle='#ffc21c';g.beginPath();g.arc(0,0,p.r*.84,0,7);g.fill();
      g.fillStyle='#fff0a0';g.beginPath();g.arc(-p.r*.12,-p.r*.12,p.r*.5,0,7);g.fill();
      g.fillStyle='#e8950a';g.fillRect(-p.r*.1,-p.r*.45,p.r*.2,p.r*.9);
      g.restore();
    } else if(p.kind==='text'){
      const size=Math.max(17,64*u),grow=Math.min(1,k*7);
      g.save();g.translate(p.x,p.y-k*110*u);g.scale(.6+.4*grow,.6+.4*grow);g.globalAlpha=Math.min(1,(1-k)*3);
      g.font=`900 ${size}px Arial,Roboto,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';
      g.lineWidth=size*.2;g.strokeStyle='#0a3a06';g.strokeText(p.text,0,0);g.fillStyle='#9dff5a';g.fillText(p.text,0,0);g.restore();
    } else if(p.kind==='ring'){
      g.save();g.globalAlpha=1-k;g.strokeStyle=p.colour;g.lineWidth=(1-k)*22*u+1;
      g.beginPath();g.ellipse(p.x,p.y,(110+k*220)*u,(70+k*190)*u,0,0,7);g.stroke();g.restore();
    } else if(p.kind==='spark'){
      const t=p.age,x=p.x+p.vx*t,y=p.y+p.vy*t+500*u*t*t;
      g.save();g.globalAlpha=1-k;g.strokeStyle=p.colour;g.lineWidth=Math.max(1.2,5*u);g.lineCap='round';
      g.beginPath();g.moveTo(x,y);g.lineTo(x-p.vx*.04,y-(p.vy+1000*u*t)*.04);g.stroke();g.restore();
    } else {
      const t=p.age,x=p.x+p.vx*t+Math.sin(t*p.spin*.6)*18*u,y=p.y+p.vy*t;
      g.save();g.translate(x,y);g.rotate(t*p.spin*.5);g.scale(1,Math.cos(t*p.spin));g.globalAlpha=Math.min(1,(1-k)*4);
      g.fillStyle=p.colour;g.fillRect(-p.size/2,-p.size/4,p.size,p.size/2);g.restore();
    }
  }
  // streaks from the edges, thicker and quicker as the multiplier climbs
  function streaks(w,h){
    const cx=w*.5,cy=h*.46,n=Math.round(10+speed*34),far=Math.hypot(w,h)*.6;
    g.save();g.lineCap='round';
    for(let i=0;i<n;i++){
      const a=i*2.39996+Math.floor(clock*7+i*.37)*.71,r=((clock*(1.1+speed)+i*.137)%1);
      const from=far*(.55+r*.4),to=from+far*(.08+speed*.16);
      g.globalAlpha=speed*.34*Math.sin(r*Math.PI);g.strokeStyle=i%4?'#ffffff':'#ffd27a';g.lineWidth=1+speed*1.6;
      g.beginPath();g.moveTo(cx+Math.cos(a)*from,cy+Math.sin(a)*from*.62);g.lineTo(cx+Math.cos(a)*to,cy+Math.sin(a)*to*.62);g.stroke();
    }
    g.restore();
  }
  function update(dt){
    clock+=dt;
    const want=speed>.01&&!calm.matches;
    parts=parts.filter(p=>{if(p.wait>0){p.wait-=dt;return true;}p.age+=dt;return p.age<p.life;});
    if(!parts.length&&!want){if(dirty){g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,canvas.width,canvas.height);dirty=false;}return;}
    const w=canvas.clientWidth,h=canvas.clientHeight,r=Math.min(1.5,window.devicePixelRatio||1);
    if(canvas.width!==Math.round(w*r)||canvas.height!==Math.round(h*r)){canvas.width=Math.round(w*r);canvas.height=Math.round(h*r);}
    g.setTransform(r,0,0,r,0,0);g.clearRect(0,0,w,h);dirty=true;
    if(want)streaks(w,h);
    for(const p of parts)if(p.wait<=0)draw(p,p.age/p.life);
  }
  return {win,milestone,confetti,crash,clear,update,
    // 0 = none, 1 = fastest
    speed(v){speed=v;},get count(){return parts.length;},get lines(){return speed;}};
}
