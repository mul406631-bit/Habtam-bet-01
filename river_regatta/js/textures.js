// All textures are painted on <canvas> at start-up, so no image files are needed.
const Textures = (()=>{
  function make(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);return c;}
  const white = ()=>make(4,4,g=>{g.fillStyle='#fff';g.fillRect(0,0,4,4)});
  // draw something four times so that it tiles without seams
  const wrapped=(w,h,x,y,fn)=>{for(const dx of [-w,0,w])for(const dy of [-h,0,h])fn(x+dx,y+dy);};

  const grass = ()=>make(512,512,(g,w,h)=>{
    const r=seeded(9);g.fillStyle='#3f8c1e';g.fillRect(0,0,w,h);
    for(let i=0;i<240;i++){const x=r()*w,y=r()*h,s=14+r()*46,c=r()<.5?'rgba(150,215,40,.38)':'rgba(10,70,16,.36)';
      wrapped(w,h,x,y,(px,py)=>{const q=g.createRadialGradient(px,py,0,px,py,s);q.addColorStop(0,c);q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(px-s,py-s,s*2,s*2);});}
    for(let i=0;i<14000;i++){g.strokeStyle=['#2c6e14','#8fd032','#55a41f','#b8e04a','#1d5a12'][r()*5|0];g.lineWidth=1.7;const x=r()*w,y=r()*h;g.beginPath();g.moveTo(x,y);g.lineTo(x+(r()-.5)*7,y-4-r()*11);g.stroke();}
    for(let i=0;i<260;i++){g.fillStyle=['#fff','#ffd626','#ff5a78','#fff','#c77bff'][r()*5|0];g.beginPath();g.arc(r()*w,r()*h,1.2+r()*1.8,0,7);g.fill();}
  });
  // spectators on a clear background: 4 different rows
  const crowd = ()=>make(1024,512,(g,w,h)=>{
    const r=seeded(11), shirts=['#f6f1e6','#fbf7ee','#e3242f','#e3242f','#1e62e0','#1e62e0','#ffb916','#17a04e','#8044c4','#ff6a1a','#223a78','#f6f1e6'],
          skins=['#8a5534','#a86b43','#6e4128','#94603c','#b87a50'];
    g.clearRect(0,0,w,h);
    for(let row=0;row<4;row++){
      const base=(row+1)*128;
      for(let x=0;x<20;x++){
        const px=x*51.2+25.6+(r()-.5)*10, top=base-92-r()*14, col=shirts[r()*shirts.length|0], skin=skins[r()*skins.length|0];
        g.fillStyle=col;g.beginPath();g.roundRect(px-23,top+30,46,base-top-30,[17,17,0,0]);g.fill();
        g.fillStyle='rgba(30,10,40,.22)';g.fillRect(px+8,top+40,13,base-top-40);
        if(r()<.28){g.strokeStyle=col;g.lineWidth=10;g.lineCap='round';g.beginPath();g.moveTo(px-17,top+44);g.lineTo(px-25,top+4);g.moveTo(px+17,top+44);g.lineTo(px+25,top+4);g.stroke();
          g.fillStyle=skin;for(const s of [-25,25]){g.beginPath();g.arc(px+s,top+1,5,0,7);g.fill();}}
        g.fillStyle=skin;g.beginPath();g.arc(px,top+18,15,0,7);g.fill();
        g.fillStyle=r()<.65?'#1d120c':shirts[r()*shirts.length|0];g.beginPath();g.arc(px,top+14,16,Math.PI*.95,Math.PI*2.05);g.fill();
        g.fillStyle='#2a140a';g.fillRect(px-7,top+17,3,3);g.fillRect(px+4,top+17,3,3);
        if(r()<.1){g.fillStyle=['#0f9a3c','#ffd51e','#e0202a'][r()*3|0];g.fillRect(px+12,top+34,22,15);}
      }
    }
  });
  // light grey building stones; the colour of towers and walls comes from the model
  const stone = ()=>make(512,512,(g,w,h)=>{
    const r=seeded(21);g.fillStyle='#6d6258';g.fillRect(0,0,w,h);
    for(let y=0,row=0;y<h;row++){const bh=row%2?36:28;let x=-(r()*50);
      while(x<w){const bw=44+r()*48,v=r();g.fillStyle=`rgb(${186+v*60|0},${176+v*58|0},${164+v*52|0})`;g.beginPath();g.roundRect(x+2,y+2,bw-5,bh-5,7);g.fill();
        g.fillStyle='rgba(255,250,235,.35)';g.fillRect(x+6,y+4,bw-14,3);g.fillStyle='rgba(40,28,20,.25)';g.fillRect(x+6,y+bh-8,bw-14,3);x+=bw;}
      y+=bh;}
    for(let i=0;i<5000;i++){g.fillStyle=r()<.5?'rgba(60,44,30,.2)':'rgba(255,245,220,.2)';g.fillRect(r()*w,r()*h,2,2);}
    for(let i=0;i<40;i++){g.fillStyle='rgba(60,110,40,.16)';g.beginPath();g.ellipse(r()*w,r()*h,8+r()*20,4+r()*9,0,0,7);g.fill();}
  });
  const rock = ()=>make(512,512,(g,w,h)=>{
    const r=seeded(31);g.fillStyle='#8a776a';g.fillRect(0,0,w,h);
    for(let i=0;i<90;i++){const x=r()*w,y=r()*h,bw=20+r()*70,bh=40+r()*130,v=r();
      wrapped(w,h,x,y,(px,py)=>{g.fillStyle=v<.34?'rgba(70,52,52,.5)':v<.67?'rgba(196,170,140,.45)':'rgba(120,100,106,.45)';
        g.beginPath();g.moveTo(px,py);g.lineTo(px+bw*.6,py-8);g.lineTo(px+bw,py+bh*.4);g.lineTo(px+bw*.7,py+bh);g.lineTo(px+bw*.1,py+bh*.8);g.closePath();g.fill();});}
    for(let i=0;i<500;i++){g.strokeStyle=r()<.55?'rgba(46,30,30,.45)':'rgba(236,214,180,.35)';g.lineWidth=1+r()*3.5;const x=r()*w,y=r()*h;g.beginPath();g.moveTo(x,y);g.lineTo(x+(r()-.5)*20,y+12+r()*50);g.stroke();}
    for(let i=0;i<90;i++){const x=r()*w,y=r()*h,s=6+r()*22;wrapped(w,h,x,y,(px,py)=>{g.fillStyle=r()<.5?'rgba(56,120,30,.55)':'rgba(110,160,40,.45)';g.beginPath();g.ellipse(px,py,s,s*.45,0,0,7);g.fill();});}
  });
  function crown(g,x,y,s){
    const q=g.createLinearGradient(0,y-s,0,y+s);q.addColorStop(0,'#fff08a');q.addColorStop(.5,'#ffc21c');q.addColorStop(1,'#d67a00');
    g.fillStyle=q;g.strokeStyle='#6b3200';g.lineWidth=s*.07;g.lineJoin='round';g.beginPath();
    [[-1,.55],[-1.12,-.55],[-.52,-.02],[0,-.85],[.52,-.02],[1.12,-.55],[1,.55]].forEach(([a,b],i)=>g[i?'lineTo':'moveTo'](x+a*s,y+b*s));
    g.closePath();g.fill();g.stroke();
    for(const [a,b] of [[-1.12,-.62],[0,-.92],[1.12,-.62]]){g.beginPath();g.arc(x+a*s,y+b*s,s*.14,0,7);g.fill();g.stroke();}
    g.fillRect(x-s,y+.68*s,s*2,s*.22);g.strokeRect(x-s,y+.68*s,s*2,s*.22);
    g.fillStyle='#d81a30';g.beginPath();g.moveTo(x,y-.05*s);g.lineTo(x+s*.18,y+.2*s);g.lineTo(x,y+.45*s);g.lineTo(x-s*.18,y+.2*s);g.fill();
  }
  const banner = ()=>make(1536,192,(g,w,h)=>{
    const q=g.createLinearGradient(0,0,0,h);q.addColorStop(0,'#3a28c8');q.addColorStop(1,'#140a5a');g.fillStyle=q;g.fillRect(0,0,w,h);
    g.strokeStyle='#ffc62a';g.lineWidth=10;g.strokeRect(6,6,w-12,h-12);
    crown(g,150,100,70);
    g.textAlign='center';g.textBaseline='middle';g.font='900 132px Arial';g.lineJoin='round';
    g.strokeStyle='#2a1200';g.lineWidth=14;g.strokeText('TOLO BIRR',888,h/2+6,1180);
    const t=g.createLinearGradient(0,40,0,150);t.addColorStop(0,'#fff6a0');t.addColorStop(1,'#ffaa0c');g.fillStyle=t;g.fillText('TOLO BIRR',888,h/2+6,1180);
  });
  const finish = ()=>make(1024,144,(g,w,h)=>{
    g.fillStyle='#0e0d12';g.fillRect(0,0,w,h);
    const c=(h-16)/3;
    for(const x0 of [14,w-14-c*5])for(let x=0;x<5;x++)for(let y=0;y<3;y++){g.fillStyle=(x+y)%2?'#14121a':'#fbfaf6';g.fillRect(x0+x*c,8+y*c,c+.5,c+.5);}
    g.textAlign='center';g.textBaseline='middle';g.font='900 116px Arial';g.fillStyle='#fff';g.fillText('FINISH',w/2,h/2+6,520);
    g.strokeStyle='#ffc62a';g.lineWidth=5;g.strokeRect(3,3,w-6,h-6);
  });
  // racing number on a clear background
  const number = (n,fill,edge)=>make(256,256,(g,w,h)=>{
    g.clearRect(0,0,w,h);g.textAlign='center';g.textBaseline='middle';g.font='italic 900 230px Arial';g.lineJoin='round';
    g.strokeStyle=edge;g.lineWidth=18;g.strokeText(String(n),w/2-4,h/2+12);g.fillStyle=fill;g.fillText(String(n),w/2-4,h/2+12);
  });
  return {white,grass,crowd,stone,rock,banner,finish,number};
})();
