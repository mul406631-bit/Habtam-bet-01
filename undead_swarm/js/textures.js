// Signs painted in code on one picture that the 3D scene uses.
function makeAtlas(){
  const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');
  // a biological hazard sign, stencilled on the crates
  g.save();g.translate(128,128);
  g.fillStyle='#ffcf1f';
  for(let i=0;i<3;i++){g.save();g.rotate(i*Math.PI*2/3);
    g.beginPath();g.arc(0,-48,58,0,Math.PI*2);g.arc(0,-66,42,0,Math.PI*2,true);g.fill('evenodd');g.restore();}
  g.globalCompositeOperation='destination-out';
  g.beginPath();g.arc(0,0,16,0,Math.PI*2);g.fill();
  for(let i=0;i<3;i++){g.save();g.rotate(i*Math.PI*2/3);g.fillRect(-4,-34,8,34);g.restore();}
  g.globalCompositeOperation='source-over';
  g.strokeStyle='#ffcf1f';g.lineWidth=11;g.beginPath();g.arc(0,0,46,0,Math.PI*2);g.setLineDash([54,42.3]);g.lineDashOffset=-21;g.stroke();
  g.restore();
  // scratches
  g.globalCompositeOperation='destination-out';const r=seeded(5);
  for(let i=0;i<260;i++){g.globalAlpha=.7;g.fillRect(r()*256,r()*256,1+r()*9,1+r()*2);}
  g.globalCompositeOperation='source-over';g.globalAlpha=1;
  // stencilled words
  g.fillStyle='#e9e2c8';g.font='900 54px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText('AMMO · 12G',384,64);
  g.fillText('DANGER',384,192);
  return c;
}
// where each sign lies on the picture: [left, top, right, bottom]
const SIGN={bio:[0,0,.5,.5],ammo:[.5,0,1,.25],danger:[.5,.25,1,.5]};
