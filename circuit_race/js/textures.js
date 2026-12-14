// All textures are painted on <canvas> at start-up, so no image files are needed.
const Textures = (()=>{
  function make(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);return c;}
  const white = ()=>make(4,4,g=>{g.fillStyle='#fff';g.fillRect(0,0,4,4)});
  const asphalt = ()=>make(512,512,(g,w,h)=>{
    const r=seeded(7); g.fillStyle='#8f8f96'; g.fillRect(0,0,w,h);
    for(let i=0;i<26000;i++){const v=60+r()*170|0;g.fillStyle=`rgb(${v},${v},${v+6})`;const s=1+r()*2.4;g.fillRect(r()*w,r()*h,s,s);}
    g.globalAlpha=.13;g.fillStyle='#000';
    for(let i=0;i<70;i++){g.fillRect(r()*w,r()*h,2+r()*7,40+r()*150);}
  });
  const crowd = ()=>make(1024,512,(g,w,h)=>{
    const r=seeded(11), shirts=['#e8262f','#1e63e8','#ffc21c','#18a54a','#ffffff','#8b3fe0','#ff7a1a','#11b8c9','#e0457b','#243a6b'],
          skins=['#8a5534','#a86b43','#6e4128','#c58a60','#d9a377'];
    g.fillStyle='#2b2145';g.fillRect(0,0,w,h);
    const rows=16, cw=w/48, ch=h/rows;
    // soft shade between rows gives depth
    for(let y=0;y<rows;y++){
      g.fillStyle='#17102c';g.fillRect(0,(y+1)*ch-7,w,7);
      for(let x=0;x<48;x++){
        const px=x*cw+cw/2+(r()-.5)*9+(y%2)*cw*.4, py=y*ch+ch*.42+(r()-.5)*8, col=shirts[r()*shirts.length|0];
        if(r()<.08) continue;
        g.fillStyle=col;g.beginPath();g.roundRect(px-8,py+3,16,19,6);g.fill();
        if(r()<.28){g.strokeStyle=col;g.lineWidth=4;g.beginPath();g.moveTo(px-7,py+9);g.lineTo(px-11,py-8);g.moveTo(px+7,py+9);g.lineTo(px+11,py-8);g.stroke();}
        g.fillStyle=skins[r()*skins.length|0];g.beginPath();g.arc(px,py-1,6,0,7);g.fill();
        g.fillStyle=r()<.75?'#1d120c':shirts[r()*shirts.length|0];g.beginPath();g.arc(px,py-3,6,Math.PI,0);g.fill();
      }
    }
  });
  // advertising boards: 4 panels side by side
  const boards = ()=>make(2048,128,(g,w,h)=>{
    const p=[['#c8102e','#fff','TOLO BIRR'],['#f5f5f5','#c8102e','WIN BIG!'],['#0a7a3b','#ffe34d','MINI CIRCUIT'],['#2b1a8f','#ffd23c','KDM RACING']];
    p.forEach(([bg,fg,t],i)=>{const x=i*512;g.fillStyle=bg;g.fillRect(x,0,512,h);g.fillStyle='rgba(255,255,255,.25)';g.fillRect(x,0,512,10);
      g.fillStyle=fg;g.font='italic 900 62px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText(t,x+256,h/2+4,470);});
  });
  const banner = ()=>make(1024,96,(g,w,h)=>{
    const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#2d62ff');gr.addColorStop(1,'#161d8c');g.fillStyle=gr;g.fillRect(0,0,w,h);
    g.fillStyle='#ffd23c';g.fillRect(0,0,w,7);g.fillRect(0,h-7,w,7);
    g.fillStyle='#fff';g.font='italic 900 52px Arial';g.textBaseline='middle';g.textAlign='center';
    g.fillText('TOLO BIRR',256,h/2+3);g.fillText('★ RACE DAY ★',768,h/2+3);
  });
  const plate = n=>make(128,64,(g,w,h)=>{g.fillStyle='#f4f4f4';g.fillRect(0,0,w,h);g.strokeStyle='#111';g.lineWidth=5;g.strokeRect(4,4,w-8,h-8);
    g.fillStyle='#0b0b12';g.font='900 52px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText(String(n),w/2,h/2+3);});
  const checker = ()=>make(512,320,(g,w,h)=>{
    g.fillStyle='#10123a';g.fillRect(0,0,w,h);
    const nx=14,ny=8,cw=w/nx,ch=h/ny;
    for(let x=0;x<nx;x++)for(let y=0;y<ny;y++){const off=Math.sin(x*.75)*14;g.fillStyle=(x+y)%2?'#f6f6f6':'#14141c';g.fillRect(x*cw,y*ch+off,cw+1,ch+1);
      g.fillStyle=`rgba(0,0,30,${.22+.22*Math.cos(x*.75)})`;g.fillRect(x*cw,y*ch+off,cw+1,ch+1);}
  });
  const show = ()=>make(512,320,(g,w,h)=>{
    const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#1636b8');gr.addColorStop(.6,'#7b2fd6');gr.addColorStop(1,'#ff7a1a');g.fillStyle=gr;g.fillRect(0,0,w,h);
    g.strokeStyle='rgba(255,255,255,.2)';g.lineWidth=10;for(let i=-6;i<7;i++){g.beginPath();g.moveTo(w/2,h);g.lineTo(w/2+i*90,0);g.stroke();}
    g.textAlign='center';g.fillStyle='#fff';g.font='italic 900 88px Arial';g.fillText('RACE',w/2,140);g.fillStyle='#ffd23c';g.fillText('LIVE',w/2,240);
  });
  const windows = ()=>make(128,256,(g,w,h)=>{
    const r=seeded(3);g.fillStyle='#dfe6f2';g.fillRect(0,0,w,h);
    for(let y=6;y<h;y+=14)for(let x=6;x<w;x+=15){g.fillStyle=r()<.14?'#fff1b8':(r()<.5?'#5d7fae':'#7f9cc4');g.fillRect(x,y,9,8);}
  });
  const blob = ()=>make(128,128,(g,w,h)=>{
    g.clearRect(0,0,w,h);g.shadowColor='rgba(0,0,0,1)';g.shadowBlur=22;g.shadowOffsetX=500;g.fillStyle='#000';g.beginPath();g.roundRect(24-500,18,80,92,24);g.fill();
  });
  const place = n=>make(128,128,(g,w,h)=>{const c=['#ffc21c','#d9e2f0','#e08a3c'][n-1];g.fillStyle='#120a45';g.beginPath();g.arc(64,64,60,0,7);g.fill();
    g.strokeStyle=c;g.lineWidth=8;g.stroke();g.fillStyle=c;g.font='900 76px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText(String(n),64,70);});
  return {place,white,asphalt,crowd,boards,banner,plate,checker,show,windows,blob};
})();
