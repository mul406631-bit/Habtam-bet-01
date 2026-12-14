// Small vector / matrix helpers (column-major, WebGL convention)
const V = {
  add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],
  sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],
  mul:(a,s)=>[a[0]*s,a[1]*s,a[2]*s],
  dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
  cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
  len:a=>Math.hypot(a[0],a[1],a[2]),
  norm:a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l]},
  lerp:(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]
};
const M = {
  id:()=>new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]),
  mul(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o},
  chain(...m){return m.reduce((a,b)=>M.mul(a,b))},
  translate(x,y,z){const o=M.id();o[12]=x;o[13]=y;o[14]=z;return o},
  scale(x,y,z){const o=M.id();o[0]=x;o[5]=y;o[10]=z;return o},
  rotX(a){const c=Math.cos(a),s=Math.sin(a),o=M.id();o[5]=c;o[6]=s;o[9]=-s;o[10]=c;return o},
  rotY(a){const c=Math.cos(a),s=Math.sin(a),o=M.id();o[0]=c;o[2]=-s;o[8]=s;o[10]=c;return o},
  rotZ(a){const c=Math.cos(a),s=Math.sin(a),o=M.id();o[0]=c;o[1]=s;o[4]=-s;o[5]=c;return o},
  point(m,p){return [m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]]},
  dir(m,p){return [m[0]*p[0]+m[4]*p[1]+m[8]*p[2],m[1]*p[0]+m[5]*p[1]+m[9]*p[2],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]]},
  // shiftY moves the horizon up/down without tilting the camera
  perspective(fovY,aspect,near,far,shiftY=0){const f=1/Math.tan(fovY/2),o=new Float32Array(16);o[0]=f/aspect;o[5]=f;o[9]=-shiftY;o[10]=(far+near)/(near-far);o[11]=-1;o[14]=2*far*near/(near-far);return o},
  ortho(l,r,b,t,n,f){const o=M.id();o[0]=2/(r-l);o[5]=2/(t-b);o[10]=-2/(f-n);o[12]=-(r+l)/(r-l);o[13]=-(t+b)/(t-b);o[14]=-(f+n)/(f-n);return o},
  lookAt(eye,at,up=[0,1,0]){const z=V.norm(V.sub(eye,at)),x=V.norm(V.cross(up,z)),y=V.cross(z,x);return new Float32Array([x[0],y[0],z[0],0, x[1],y[1],z[1],0, x[2],y[2],z[2],0, -V.dot(x,eye),-V.dot(y,eye),-V.dot(z,eye),1])}
};
// Deterministic random so the scene looks the same on every phone
function seeded(seed){let s=seed>>>0;return()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}}
function catmull(p0,p1,p2,p3,t){const t2=t*t,t3=t2*t;return .5*(2*p1+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t2+(-p0+3*p1-3*p2+p3)*t3)}

// The camera view that matches the reference picture (1672 x 941).
// at(u,v,depth) gives the point seen at picture position u,v, measured from the camera.
const View=(()=>{
  const W=1672,H=941,FOV=50*Math.PI/180,HORIZON=392,SHIFT=1-2*HORIZON/H,EYE=[0,1.58,0],T=Math.tan(FOV/2),A=W/H;
  return {W,H,FOV,SHIFT,EYE,HORIZON,ASPECT:A,
    local:(u,v,d)=>[(u/W*2-1)*d*T*A, (1-v/H*2-SHIFT)*d*T, -d],
    at:(u,v,d)=>[(u/W*2-1)*d*T*A, EYE[1]+(1-v/H*2-SHIFT)*d*T, -d],
    // size in the world of one picture pixel at a depth
    px:d=>2*d*T/H};
})();
