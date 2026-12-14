// Signs and symbols painted with canvas into one picture, so there are no image files.
const Atlas=(()=>{
  const S=1024;
  // regions in the picture: x, y, width, height
  const R={finish:[0,0,640,256],check:[640,0,384,192],skull:[0,256,256,256],atom:[256,256,256,256],arrows:[512,256,256,256],window:[768,256,128,128]};
  function paint(){
    const c=document.createElement('canvas');c.width=c.height=S;const g=c.getContext('2d');
    const at=(name,fn)=>{const [x,y,w,h]=R[name];g.save();g.translate(x,y);g.beginPath();g.rect(0,0,w,h);g.clip();fn(w,h);g.restore();};
    const round=(x,y,w,h,r)=>{g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();};
    at('finish',(w,h)=>{
      round(4,4,w-8,h-8,34);g.fillStyle='#1c0b24';g.fill();
      g.lineWidth=14;g.strokeStyle='#ffb21e';g.stroke();
      g.fillStyle='#fff3b0';for(let i=0;i<19;i++){const x=32+i*(w-64)/18;for(const y of [27,h-27]){g.beginPath();g.arc(x,y,7,0,7);g.fill();}}
      g.font='italic 900 150px "Arial Black",Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';
      g.shadowColor='#ff6a00';g.shadowBlur=40;g.strokeStyle='#c23a00';g.lineWidth=18;g.strokeText('FINISH',w/2,h/2+4,w-70);
      const gr=g.createLinearGradient(0,60,0,200);gr.addColorStop(0,'#ffffff');gr.addColorStop(.55,'#ffe9a8');gr.addColorStop(1,'#ff9a1f');
      g.shadowBlur=0;g.fillStyle=gr;g.fillText('FINISH',w/2,h/2+4,w-70);
    });
    at('check',(w,h)=>{const n=8,m=4;for(let i=0;i<n;i++)for(let j=0;j<m;j++){g.fillStyle=(i+j)%2?'#101016':'#f2f2f8';g.fillRect(i*w/n,j*h/m,w/n+1,h/m+1);}});
    at('skull',(w,h)=>{
      g.translate(w/2,h/2);g.rotate(Math.PI/4);round(-86,-86,172,172,18);g.fillStyle='#ffc414';g.fill();g.lineWidth=12;g.strokeStyle='#15100a';g.stroke();g.rotate(-Math.PI/4);
      g.fillStyle=g.strokeStyle='#15100a';g.lineCap='round';g.lineWidth=18;
      for(const s of [1,-1]){g.beginPath();g.moveTo(-55*s,22);g.lineTo(55*s,72);g.stroke();for(const [x,y] of [[-55*s,22],[55*s,72]]){g.beginPath();g.arc(x,y,12,0,7);g.fill();}}
      g.beginPath();g.arc(0,-22,50,0,7);g.fill();g.fillRect(-27,6,54,32);
      g.fillStyle='#ffc414';for(const x of [-21,21]){g.beginPath();g.arc(x,-20,14,0,7);g.fill();}
      g.beginPath();g.moveTo(0,-4);g.lineTo(-8,12);g.lineTo(8,12);g.fill();g.fillRect(-13,24,5,15);g.fillRect(8,24,5,15);g.fillRect(-2,24,5,15);
    });
    at('atom',(w,h)=>{
      g.translate(w/2,h/2);g.beginPath();g.arc(0,0,116,0,7);g.fillStyle='#ffd21e';g.fill();g.lineWidth=10;g.strokeStyle='#17120a';g.stroke();
      g.fillStyle='#17120a';for(let k=0;k<3;k++){const a=-Math.PI/2+k*Math.PI*2/3;g.beginPath();g.arc(0,0,90,a-.52,a+.52);g.arc(0,0,32,a+.52,a-.52,true);g.fill();}
      g.beginPath();g.arc(0,0,20,0,7);g.fill();
    });
    at('arrows',(w,h)=>{g.lineJoin='miter';g.lineCap='round';g.lineWidth=30;g.shadowBlur=24;
      for(let i=0;i<3;i++){g.strokeStyle=g.shadowColor=['#37d8ff','#8f6bff','#ff4fd8'][i];g.beginPath();g.moveTo(34+i*66,46);g.lineTo(100+i*66,128);g.lineTo(34+i*66,210);g.stroke();}});
    at('window',(w,h)=>{g.fillStyle='#ffca58';round(40,12,48,104,24);g.fill();});
    return c;
  }
  // corners of a region as uv: top-left u,v and bottom-right u,v
  const uv=name=>{const [x,y,w,h]=R[name];return [(x+1)/S,(y+1)/S,(x+w-1)/S,(y+h-1)/S];};
  // a flat sign: centre, half-width vector, half-height vector
  function sign(b,name,c,right,up){
    const [u0,v0,u1,v1]=uv(name),p=(i,j)=>V.add(c,V.add(V.mul(right,i),V.mul(up,j)));
    b.quad(p(-1,-1),p(1,-1),p(1,1),p(-1,1),[[u0,v1],[u1,v1],[u1,v0],[u0,v0]],V.norm(V.cross(right,up)));
  }
  return {paint,uv,sign};
})();
