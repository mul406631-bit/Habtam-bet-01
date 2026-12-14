// WebGL2 renderer: mirrored water, sun shadows, skinned characters, bloom, particles.
const SUN = (()=>{const v=[-0.42,0.72,0.55],l=Math.hypot(...v);return v.map(x=>x/l)})();
// The three large waves: [direction x, direction z, wave number, speed, height].
// The same numbers move the water in the shader and lift the boats in JavaScript.
const WAVES=[[.96,.29,.70,1.7,.075],[.28,.96,1.15,2.3,.045],[-.72,.69,1.95,3.1,.024]];
function waterHeight(x,z,t,flow=[0,0]){
  let h=0;for(const [dx,dz,k,w,a] of WAVES) h+=a*Math.sin((dx*(x+flow[0])+dz*(z+flow[1]))*k+t*w);return h;
}
const COMMON = `
precision highp float;
vec3 toLin(vec3 c){return c*c;}
vec3 skyColor(vec3 d){
  float h=clamp(d.y,0.,1.);
  vec3 c=mix(vec3(.55,.80,.99),vec3(.03,.28,.86),pow(clamp(h*3.4,0.,1.),.7));
  c=mix(c,vec3(.008,.10,.58),smoothstep(.32,1.,h));
  return c;
}`;

const WAVEDEF='const vec4 WK[3]=vec4[3]('+WAVES.map(w=>`vec4(${w.slice(0,4).map(v=>v.toFixed(3)).join(',')})`).join(',')+'); const float WA[3]=float[3]('+WAVES.map(w=>w[4].toFixed(4)).join(',')+');';
const VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in vec2 aUv;
layout(location=3) in vec3 aCol; layout(location=4) in vec4 aMat;
layout(location=5) in vec3 aJoint; layout(location=6) in vec3 aWeight;
uniform mat4 uVP,uModel,uLightVP; uniform float uTime,uSkinned; uniform mat4 uBones[24]; uniform vec2 uFlow;
${WAVEDEF}
out vec3 vW,vN,vL,vCol; out vec2 vUv; out vec4 vMat,vShadow;
void main(){
  vec3 p=aPos, nr=aNrm;
  if(uSkinned>.5){ mat4 s=uBones[int(aJoint.x+.5)]*aWeight.x+uBones[int(aJoint.y+.5)]*aWeight.y+uBones[int(aJoint.z+.5)]*aWeight.z;
    p=(s*vec4(p,1.)).xyz; nr=mat3(s)*nr; }
  if(aMat.w>2.5&&aMat.w<3.5){ float a=aUv.x; p.z+=sin(uTime*6.-a*7.+aPos.x*.7)*.26*a; p.y+=sin(uTime*5.-a*5.+aPos.x)*.07*a; }
  vec4 w=uModel*vec4(p,1.);
  if(aMat.w>9.5&&aMat.w<10.5){ for(int i=0;i<3;i++) w.y+=WA[i]*sin(dot(WK[i].xy,w.xz+uFlow)*WK[i].z+uTime*WK[i].w); }
  vW=w.xyz; vN=mat3(uModel)*nr; vL=aPos; vUv=aUv; vCol=aCol; vMat=aMat;
  vShadow=uLightVP*vec4(w.xyz+normalize(vN)*.03,1.);
  gl_Position=uVP*w;
}`;

const FS = `#version 300 es
${COMMON}
precision highp sampler2DShadow;
in vec3 vW,vN,vL,vCol; in vec2 vUv; in vec4 vMat,vShadow;
uniform sampler2D uTex,uRefl; uniform sampler2DShadow uShadow;
uniform vec3 uEye; uniform float uTime,uGlow,uShadowTexel,uFog,uTint,uMirror,uMirrorOn; uniform vec2 uRes,uFlow; uniform vec4 uBoats[4];
${WAVEDEF}
out vec4 o;
// a hash that stays smooth far from the origin, also on phone graphics chips
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float shadow(){
  vec3 s=vShadow.xyz/vShadow.w*.5+.5;
  if(s.x<0.||s.x>1.||s.y<0.||s.y>1.||s.z>1.) return 1.;
  float a=0.; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++) a+=texture(uShadow,vec3(s.xy+vec2(x,y)*uShadowTexel*1.4,s.z-.0012));
  return a/9.;
}
vec3 envColor(vec3 r){
  if(r.y<0.) return mix(vec3(.06,.20,.36),vec3(.008,.05,.11),clamp(-r.y*3.,0.,1.));
  vec3 c=skyColor(r);
  c+=vec3(.8)*smoothstep(.09,0.,abs(r.y-.5))*.6;
  c=mix(vec3(.10,.24,.16),c,smoothstep(.02,.16,r.y));
  return c;
}
float fbm2(vec2 p){return noise(p)*.62+noise(mat2(.80,.60,-.60,.80)*p*2.3+7.1)*.38;}
// white water: around each hull, in the two arms of the wake and in the churn behind
float foamAt(vec2 p){
  float f=0.;
  for(int i=0;i<4;i++){
    vec4 b=uBoats[i]; if(b.w<=0.) continue;
    vec2 d=p-b.xy, F=vec2(cos(b.z),sin(b.z)); float u=dot(d,F), v=dot(d,vec2(-F.y,F.x));
    if(u>5.||u<-26.||abs(v)>12.) continue;
    float hull=length(vec2((u+.2)/3.4,v/1.75));
    f=max(f,smoothstep(1.5,.75,hull)*(.45+.55*b.w));
    if(u<-1.5){ float back=-u-1.5, w=1.15+back*.30;
      float arms=exp(-pow((abs(v)-w)/(.28+back*.045),2.))*exp(-back*.12);
      float churn=exp(-pow(v/(.65+back*.10),2.))*exp(-back*.17);
      f=max(f,(arms*.85+churn)*b.w); }
  }
  return f;
}
vec3 water(){
  vec2 p=vW.xz+uFlow;
  float dist=length(vW-uEye);
  // slope of the large waves, then small ripples that fade with distance
  vec2 g=vec2(0.);
  for(int i=0;i<3;i++) g+=WK[i].xy*WK[i].z*WA[i]*cos(dot(WK[i].xy,p)*WK[i].z+uTime*WK[i].w);
  float fine=clamp(1.-dist/150.,.16,1.);
  for(int i=0;i<3;i++){
    float s=i==0?.62:i==1?1.55:3.9; vec2 q=p*s+vec2(uTime*(i==1?-1.1:.8),uTime*(i==2?1.2:.55));
    float h=noise(q); g+=vec2(noise(q+vec2(.12,0.))-h,noise(q+vec2(0.,.12))-h)*(i==0?1.5:i==1?2.0:1.25)*fine;
  }
  vec3 N=normalize(vec3(-g.x,1.,-g.y)), E=normalize(uEye-vW), R=reflect(-E,N); R.y=abs(R.y);
  float sh=shadow();
  vec3 refl;
  if(uMirrorOn>.5){
    vec2 suv=gl_FragCoord.xy/uRes+N.xz*vec2(.05,.11)*clamp(18./dist,.3,1.);
    refl=texture(uRefl,clamp(suv,.002,.998)).rgb*2.; refl*=refl;
  } else refl=envColor(R);
  float facing=clamp(dot(N,E),0.,1.), fres=.04+.72*pow(1.-facing,3.8);
  vec3 body=mix(vec3(.001,.060,.230),vec3(.004,.185,.520),pow(1.-facing,1.4));
  // darker troughs and lighter faces give the chop its shape
  body*=.78+.62*clamp(.5-g.x*.9-g.y*.35,0.,1.);
  body+=vec3(.004,.12,.17)*clamp(vW.y*5.+.25,0.,1.);            // light through the crests
  float shore=smoothstep(-26.,-32.,vW.z)+smoothstep(66.,79.,vW.z);
  body=mix(body,vec3(.012,.10,.075),clamp(shore,0.,1.));
  vec3 col=mix(body*(.62+.38*sh),refl*vec3(.66,.86,1.08),clamp(fres,0.,.66));
  vec3 H=normalize(SUNDIR+E);
  col+=vec3(1.,.95,.82)*(pow(max(dot(N,H),0.),260.)*3.2+pow(max(dot(N,H),0.),40.)*.12)*sh;
  // sun sparkle on the little ripples
  col+=vec3(1.5,1.7,2.0)*smoothstep(.88,.98,noise(p*11.3+vec2(uTime*2.1,-uTime))*noise(p*4.1-uTime*1.3)*1.35)*fine*sh*.7;
  // foam
  float n=fbm2(p*2.1+vec2(uTime*.7,0.))*.65+noise(p*6.5-uTime)*.35;
  float amount=foamAt(vW.xz);
  amount=max(amount,smoothstep(-30.6,-32.2,vW.z)*.75);
  float caps=smoothstep(.76,.96,fbm2(p*vec2(.38,.7)+uTime*.2))*smoothstep(.56,.86,fbm2(p*vec2(4.2,6.5)))*.20*fine;
  float foam=clamp(smoothstep(.97-amount,1.22-amount*.85,n+.12)*step(.03,amount)+caps,0.,1.);
  // lace: bubbles and streaks inside the white water
  const mat2 TURN=mat2(.80,.60,-.60,.80);
  vec2 lp=TURN*p;
  float lace=noise(lp*5.3+vec2(uTime*1.6,uTime*.4))*.45+noise(TURN*lp*11.-uTime*2.)*.35+noise(TURN*p.yx*2.4+uTime)*.20;
  foam*=mix(1.,smoothstep(.22,.72,lace),clamp(1.15-amount*.75,0.,1.)*fine+.25*fine);
  vec3 white=mix(vec3(.28,.55,.82),vec3(.82,.92,1.02),smoothstep(.2,.8,lace*.7+n*.4));
  col=mix(col,white*(.55+.55*sh),foam*.94);
  return col;
}
void main(){
  float kind=floor(vMat.w+.5);
  if(uMirror>.5&&vW.y<-.02) discard;
  vec3 N=normalize(vN), E=normalize(uEye-vW);
  if(kind==10.){
    vec3 c=water();
    float far=1.-exp(-max(length(vW-uEye)-110.,0.)*.0026);
    c=mix(c,vec3(.42,.62,.90),clamp(far,0.,.6)*uFog);
    o=vec4(sqrt(max(c,0.))*.5,1.); return;
  }
  if(kind==11.){
    // falling water: fast streaks, brighter where it breaks up
    float a=noise(vec2(vUv.x*70.,vUv.y*5.+uTime*2.4)), b=noise(vec2(vUv.x*23.+9.,vUv.y*11.+uTime*4.1));
    float edge=min(vUv.x,1.-vUv.x)*7.;
    if(edge<noise(vec2(vUv.x*31.,vUv.y*9.+uTime*3.))*.9) discard;
    float white=clamp(a*.65+b*.6-.2+smoothstep(.35,0.,vUv.y)*.5,0.,1.);
    vec3 c=mix(vec3(.16,.38,.62),vec3(.93,.97,1.02),white);
    float far=1.-exp(-max(length(vW-uEye)-110.,0.)*.0022);
    c=mix(c,vec3(.42,.62,.90),clamp(far,0.,.6)*uFog);
    o=vec4(sqrt(c)*.5,1.); return;
  }
  if(dot(N,E)<0.&&kind!=7.) N=-N;
  vec2 uv=vUv;
  if(kind==2.){ vec2 cell=floor(uv*vec2(20.,4.)); float h=hash(cell);
    uv.y+=max(0.,sin(uTime*(3.+h*5.)+h*30.))*step(.35,h)*.011; }
  vec4 tex=texture(uTex,uv);
  if(kind==6.){ o=vec4(.03,.012,.004,tex.a*.5); return; }
  if(tex.a<.5&&kind!=6.) discard;
  vec3 base=vCol*tex.rgb;
  base*=uTint;
  vec3 albedo=toLin(base);
  if(kind==7.){
    float n=noise(vL.xy*31.+vL.z*19.)*.6+noise(vL.zy*77.+vL.x*53.)*.4;
    albedo*=.84+.32*n;
    albedo*=.90+.20*noise(vL.xy*5.3+vL.z*4.);
    N=normalize(N+(vec3(noise(vL.xy*60.),noise(vL.yz*60.),noise(vL.zx*60.))-.5)*.22);
  }
  if(kind==8.){
    albedo*=mix(.80,1.14,noise(vW.xz*.11))*(.90+.20*noise(vW.xz*1.3))*(.93+.14*noise(vW.xz*7.));
  }
  if(kind==12.){
    float n=noise(vW.xy*3.3+vW.z*2.1)*.6+noise(vW.zy*8.1+vW.x*6.7)*.4;
    albedo*=.42+1.2*n*n+.12;
    albedo=mix(albedo,albedo*vec3(1.9,1.55,.55),smoothstep(.62,.9,n)*.6);
    N=normalize(N+(vec3(noise(vW.xy*4.),noise(vW.yz*4.),noise(vW.zx*4.))-.5)*1.5);
  }
  float sh=shadow(), raw=dot(N,SUNDIR), ndl=max(raw,0.);
  if(kind==7.||kind==9.||kind==12.) ndl=max((raw+.25)/1.25,0.);
  vec3 amb=mix(vec3(.24,.40,.56),vec3(.52,.66,.90),N.y*.5+.5);
  vec3 col=albedo*(amb*.74+vec3(1.34,1.20,.98)*ndl*sh);
  vec3 H=normalize(SUNDIR+E);
  col+=vec3(1.,.93,.8)*pow(max(dot(N,H),0.),vMat.y)*vMat.x*sh*1.4;
  float fres=pow(1.-clamp(dot(N,E),0.,1.),4.);
  vec3 R=reflect(-E,N);
  if((kind==7.||kind==9.)){
    float rim=pow(1.-clamp(dot(N,E),0.,1.),2.6)*clamp(dot(-E,SUNDIR)*.5+.8,0.,1.);
    col+=albedo*vec3(1.1,.8,.45)*rim*.55+vec3(.035,.018,.006)*rim;
  } else if(kind==1.){
    // glossy gel coat
    col+=envColor(R)*(.05+.55*fres);
    col+=vec3(1.,.95,.85)*pow(max(dot(N,H),0.),120.)*sh*1.6;
  } else if(vMat.x>.1){
    col=mix(col,envColor(R),clamp(vMat.x*(.10+.75*fres),0.,1.));
  }
  col+=toLin(base)*vMat.z*uGlow;
  if(kind==2.) col=toLin(base)*(.62+.40*sh)*(.72+.28*smoothstep(0.,.55,fract(uv.y*4.)))+vec3(.012,.01,.008);
  if(kind!=5.){
    float dist=length(vW-uEye);
    float fog=1.-exp(-max(dist-135.,0.)*.0019);
    col=mix(col,vec3(.42,.62,.90),clamp(fog,0.,.55)*uFog);
  }
  o=vec4(sqrt(max(col,0.))*.5,1.);
}`;

const QUAD_VS = `#version 300 es
out vec2 vUv; void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vUv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;

const SKY_FS = `#version 300 es
${COMMON}
in vec2 vUv; uniform mat4 uInv; uniform float uTime; out vec4 o;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=0.,s=.5;for(int i=0;i<5;i++){a+=noise(p)*s;p=p*2.07+13.1;s*=.5;}return a;}
void main(){
  vec4 a=uInv*vec4(vUv*2.-1.,-1.,1.), b=uInv*vec4(vUv*2.-1.,1.,1.);
  vec3 d=normalize(b.xyz/b.w-a.xyz/a.w);
  vec3 c=skyColor(d);
  vec2 p=d.xz/(max(d.y,0.)+.16)*1.6+vec2(uTime*.006,0.);
  float f=fbm(p*1.25), cl=smoothstep(.47,.68,f)*smoothstep(.0,.07,d.y);
  vec3 cc=mix(vec3(.60,.68,.90),vec3(1.12,1.06,.96),smoothstep(.45,.75,fbm(p*1.25+vec2(-.12,.16))));
  c=mix(c,cc,cl*.95);
  c+=vec3(1.,.82,.58)*pow(1.-clamp(abs(d.y)*5.,0.,1.),2.)*.22;
  o=vec4(sqrt(c)*.5,1.);
}`;

const BLUR_FS = `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uTex; uniform vec2 uStep; uniform float uCut; out vec4 o;
vec3 s(vec2 u){vec3 c=texture(uTex,u).rgb*2.; if(uCut>0.){float l=max(c.r,max(c.g,c.b)); c*=max(l-uCut,0.)/max(l,.001);} return c;}
void main(){
  vec3 c=s(vUv)*.227;
  c+=(s(vUv+uStep*1.385)+s(vUv-uStep*1.385))*.316;
  c+=(s(vUv+uStep*3.23)+s(vUv-uStep*3.23))*.070;
  o=vec4(c*.5,1.);
}`;

const POST_FS = `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uTex,uB1,uB2; uniform float uBlur; out vec4 o;
void main(){
  vec3 c=texture(uTex,vUv).rgb*2.;
  vec2 dir=vUv-vec2(.5,.56); float amt=uBlur*smoothstep(.16,.62,length(dir));
  if(amt>.001){ vec3 a=c; for(int i=1;i<7;i++) a+=texture(uTex,vUv-dir*amt*float(i)/6.).rgb*2.; c=a/7.; }
  c+=texture(uB1,vUv).rgb*2.*.55+texture(uB2,vUv).rgb*2.*.75;
  c=mix(c, 1.-exp(-(c-.78)*2.6)*.22-.0, step(.78,c)*step(.0,c));
  c=mix(c,vec3(.78)+(1.-exp(-max(c-.78,0.)/.22))*.22,step(.78,c));
  float l=dot(c,vec3(.299,.587,.114));
  c=mix(vec3(l),c,1.20);
  c=mix(c,c*c*(3.-2.*c),.22);
  vec2 q=vUv-.5; c*=1.-dot(q,q)*.30;
  o=vec4(c,1.);
}`;

const PART_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec2 aCorner; layout(location=2) in vec4 aCol; layout(location=3) in vec3 aExtra;
uniform mat4 uProj,uView; out vec2 vC; out vec4 vCol; out float vShape;
void main(){
  float c=cos(aExtra.y), s=sin(aExtra.y);
  vec2 k=aCorner; if(abs(aExtra.z-1.)<.5) k.y*=.55*abs(cos(aExtra.y*2.3))+.08;
  vec2 q=mat2(c,s,-s,c)*k*aExtra.x;
  vec4 p=uView*vec4(aPos,1.); p.xy+=q;
  vC=aCorner; vCol=aCol; vShape=aExtra.z; gl_Position=uProj*p;
}`;
const PART_FS = `#version 300 es
precision highp float; in vec2 vC; in vec4 vCol; in float vShape; out vec4 o;
// a hash that stays smooth far from the origin, also on phone graphics chips
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
void main(){
  float a=vCol.a;
  if(vShape<.5){ float r=length(vC); float lumpy=.76+.24*sin(vC.x*6.+vCol.r*40.)*sin(vC.y*5.+vCol.g*60.); a*=smoothstep(1.,.12,r)*lumpy; }
  else if(vShape>1.5){
    // a burst of splashing water: many small drops around a thin core
    float r=length(vC), seed=fract(vShape)*91.;
    float d=noise(vC*3.6+seed)*.6+noise(vC*8.5-seed)*.4;
    a*=smoothstep(1.,.35,r)*(smoothstep(.50,.68,d)*.92+.30*smoothstep(.75,.0,r)*d);
  }
  if(a<.004) discard;
  o=vec4(sqrt(vCol.rgb)*.5,a);
}`;
const IDENTITY=new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
// six clip planes of a view-projection matrix
function frustum(m){
  const out=[];
  for(let i=0;i<3;i++)for(const s of [1,-1]){
    const p=[m[3]+s*m[i],m[7]+s*m[4+i],m[11]+s*m[8+i],m[15]+s*m[12+i]],l=Math.hypot(p[0],p[1],p[2])||1;out.push(p.map(v=>v/l));
  }
  return out;
}
// from best to fastest
const TIERS=[
  {scale:1,   mirror:true, mirrorShift:1, shadows:true},
  {scale:.82, mirror:true, mirrorShift:1, shadows:true},
  {scale:.72, mirror:true, mirrorShift:2, shadows:true},
  {scale:.64, mirror:false,mirrorShift:2, shadows:true},
  {scale:.55, mirror:false,mirrorShift:2, shadows:false}
];
class Renderer {
  constructor(canvas){
    const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'});
    if(!gl) throw new Error('WebGL2 is not supported on this device.');
    this.gl=gl; this.canvas=canvas;
    this.hdr=!!gl.getExtension('EXT_color_buffer_float');
    const low=(navigator.hardwareConcurrency||4)<=4||(navigator.deviceMemory||8)<=3;
    this.startTier=low?1:0;
    this.quality={shadow:low?1024:2048, msaa:low?2:4};this.setTier(this.startTier);
    this.stats={draws:0,triangles:0};this.culling=true;
    const fs=FS.replace(/SUNDIR/g,`vec3(${SUN.map(x=>x.toFixed(5)).join(',')})`);
    this.main=this.program(VS,fs);
    this.depth=this.program(VS,`#version 300 es\nprecision highp float; void main(){}`);
    this.sky=this.program(QUAD_VS,SKY_FS);
    this.blur=this.program(QUAD_VS,BLUR_FS);
    this.post=this.program(QUAD_VS,POST_FS);
    this.emptyVao=gl.createVertexArray();
    this.part=this.program(PART_VS,PART_FS);
    this.partVao=gl.createVertexArray();gl.bindVertexArray(this.partVao);
    this.partBuf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.partBuf);
    let off=0;[3,2,4,3].forEach((n,i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,48,off);off+=n*4;});
    gl.bindVertexArray(null);
    this.white=this.texture(Textures.white());
    this.shadowMap=this.makeShadow(this.quality.shadow);
    this.lightView=M.lookAt(V.mul(SUN,60),[0,0,0]);
    this.targets=null;
  }
  setTier(n){this.tier=Math.max(0,Math.min(TIERS.length-1,n));Object.assign(this.quality,TIERS[this.tier]);this.dirty=true;}
  program(vs,fs){
    const gl=this.gl,p=gl.createProgram();
    for(const [t,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
      const s=gl.createShader(t);gl.shaderSource(s,src);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p,s);
    }
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u={};
    for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){const n=gl.getActiveUniform(p,i).name;u[n]=gl.getUniformLocation(p,n);}
    return {p,u};
  }
  texture(img,flipped){
    const gl=this.gl,t=gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,!flipped);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);
    const a=gl.getExtension('EXT_texture_filter_anisotropic');
    if(a) gl.texParameterf(gl.TEXTURE_2D,a.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,gl.getParameter(a.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    return t;
  }
  // skin: optional Float32Array with 6 numbers per vertex (3 joints, 3 weights)
  mesh(b,skin){
    const gl=this.gl,vao=gl.createVertexArray();gl.bindVertexArray(vao);
    const vb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(b.v),gl.STATIC_DRAW);
    const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(b.i),gl.STATIC_DRAW);
    let off=0;[3,3,2,3,4].forEach((n,i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,60,off);off+=n*4;});
    if(skin){
      const sb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,sb);gl.bufferData(gl.ARRAY_BUFFER,skin,gl.STATIC_DRAW);
      for(let i=0;i<2;i++){gl.enableVertexAttribArray(5+i);gl.vertexAttribPointer(5+i,3,gl.FLOAT,false,24,i*12);}
    }
    gl.bindVertexArray(null);
    // bounding sphere for culling
    const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];
    for(let i=0;i<b.v.length;i+=15)for(let k=0;k<3;k++){const v=b.v[i+k];if(v<lo[k])lo[k]=v;if(v>hi[k])hi[k]=v;}
    const center=lo.map((v,k)=>(v+hi[k])/2),radius=Math.hypot(...hi.map((v,k)=>v-lo[k]))/2+.4;
    return {vao,count:b.i.length,center,radius:skin?radius*1.35:radius};
  }
  makeShadow(size){
    const gl=this.gl,t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
    gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,size,size);
    for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D,k,v);
    const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,t,0);
    return {t,fb,size};
  }
  target(w,h,depth=false,samples=0){
    const gl=this.gl,fmt=this.hdr?gl.RGBA16F:gl.RGBA8;
    const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texStorage2D(gl.TEXTURE_2D,1,fmt,w,h);
    for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D,k,v);
    const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
    const t={tex,fb,w,h,rbs:[]};
    const rb=(f,att,n)=>{const r=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,r);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,n,f,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,att,gl.RENDERBUFFER,r);t.rbs.push(r);};
    if(samples){
      t.ms=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,t.ms);
      const n=Math.min(samples,...Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER,fmt,gl.SAMPLES)).slice(0,1));
      rb(fmt,gl.COLOR_ATTACHMENT0,n);rb(gl.DEPTH_COMPONENT24,gl.DEPTH_ATTACHMENT,n);
    } else if(depth) rb(gl.DEPTH_COMPONENT24,gl.DEPTH_ATTACHMENT,0);
    return t;
  }
  resize(){
    const gl=this.gl,dpr=Math.min(window.devicePixelRatio||1,1.75)*this.quality.scale;
    let w=Math.round(this.canvas.clientWidth*dpr),h=Math.round(this.canvas.clientHeight*dpr);
    const cap=Math.min(1,1920/Math.max(w,h,1));w=Math.max(2,Math.round(w*cap));h=Math.max(2,Math.round(h*cap));
    if(this.targets&&this.canvas.width===w&&this.canvas.height===h&&!this.dirty) return;
    this.dirty=false;
    this.canvas.width=w;this.canvas.height=h;
    if(this.targets) for(const t of Object.values(this.targets)){gl.deleteTexture(t.tex);gl.deleteFramebuffer(t.fb);if(t.ms)gl.deleteFramebuffer(t.ms);t.rbs.forEach(r=>gl.deleteRenderbuffer(r));}
    const q=(n)=>[Math.max(1,w>>n),Math.max(1,h>>n)];
    this.targets={scene:this.target(w,h,true,this.quality.msaa),mirror:this.target(...q(this.quality.mirrorShift),true),
      a1:this.target(...q(2)),b1:this.target(...q(2)),a2:this.target(...q(3)),b2:this.target(...q(3))};
  }
  visible(it,planes,eye,reach){
    const m=it.mesh,c=it.model?M.point(it.model,m.center):m.center;
    for(const p of planes) if(p[0]*c[0]+p[1]*c[1]+p[2]*c[2]+p[3]<-m.radius) return false;
    return !reach||Math.hypot(c[0]-eye[0],c[1]-eye[1],c[2]-eye[2])-m.radius<reach;
  }
  drawList(prog,items,filter,planes,eye,reach){
    const gl=this.gl;
    for(const it of items){
      if(it.hidden||!filter(it)||(this.culling&&planes&&!this.visible(it,planes,eye,reach))) continue;
      // characters cast their shadow with a lighter copy of the mesh
      const mesh=prog===this.depth&&it.shadowMesh||it.mesh;
      this.stats.draws++;this.stats.triangles+=mesh.count/3;
      gl.uniformMatrix4fv(prog.u.uModel,false,it.model||IDENTITY);
      if(prog===this.main){
        gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,it.tex||this.white);
        gl.uniform1f(prog.u.uGlow,it.glow??1);gl.uniform1f(prog.u.uTint,it.tint??1);
      }
      gl.uniform1f(prog.u.uSkinned,it.bones?1:0);
      if(it.bones) gl.uniformMatrix4fv(prog.u['uBones[0]'],false,it.bones);
      gl.bindVertexArray(mesh.vao);gl.drawElements(gl.TRIANGLES,mesh.count,gl.UNSIGNED_INT,0);
    }
  }
  // keep the sun shadow box centred on the action, snapped to whole texels to avoid shimmer
  fitShadow(focus){
    const R=22, p=M.point(this.lightView,focus), t=R*2/this.shadowMap.size, x=Math.round(p[0]/t)*t, y=Math.round(p[1]/t)*t, d=-p[2];
    this.lightVP=M.mul(M.ortho(x-R,x+R,y-R,y+R,d-70,d+80),this.lightView);
  }
  fullscreen(){this.gl.bindVertexArray(this.emptyVao);this.gl.drawArrays(this.gl.TRIANGLES,0,3);}
  // a picture of a few objects on a clear background, returned as an image address
  portrait(items,cam,w,h){
    const gl=this.gl,fb=gl.createFramebuffer(),out=gl.createFramebuffer(),rbs=[];
    const rb=(target,format,att,n)=>{const r=gl.createRenderbuffer();rbs.push(r);gl.bindRenderbuffer(gl.RENDERBUFFER,r);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER,n,format,w,h);gl.bindFramebuffer(gl.FRAMEBUFFER,target);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,att,gl.RENDERBUFFER,r);};
    const n=Math.min(4,gl.getParameter(gl.MAX_SAMPLES));
    rb(fb,gl.RGBA8,gl.COLOR_ATTACHMENT0,n);rb(fb,gl.DEPTH_COMPONENT24,gl.DEPTH_ATTACHMENT,n);rb(out,gl.RGBA8,gl.COLOR_ATTACHMENT0,0);
    this.fitShadow(cam.focus);
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.shadowMap.fb);gl.viewport(0,0,this.shadowMap.size,this.shadowMap.size);
    gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.depth.p);gl.uniformMatrix4fv(this.depth.u.uVP,false,this.lightVP);gl.uniform1f(this.depth.u.uTime,0);
    this.drawList(this.depth,items,i=>i.cast);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const m=this.main,vp=M.mul(M.perspective(cam.fov,w/h,.3,100),M.lookAt(cam.eye,cam.at));
    gl.useProgram(m.p);
    gl.uniformMatrix4fv(m.u.uVP,false,vp);gl.uniformMatrix4fv(m.u.uLightVP,false,this.lightVP);gl.uniform3fv(m.u.uEye,cam.eye);
    gl.uniform1f(m.u.uTime,0);gl.uniform1f(m.u.uShadowTexel,1/this.shadowMap.size);gl.uniform1f(m.u.uFog,0);
    gl.uniform1f(m.u.uMirror,0);gl.uniform1f(m.u.uMirrorOn,0);gl.uniform2f(m.u.uRes,w,h);gl.uniform2f(m.u.uFlow,0,0);
    gl.uniform1i(m.u.uTex,0);gl.uniform1i(m.u.uShadow,1);gl.uniform1i(m.u.uRefl,2);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.shadowMap.t);
    gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,this.white);
    this.drawList(m,items,i=>!i.blend);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fb);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,out);
    gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
    const px=new Uint8Array(w*h*4);gl.bindFramebuffer(gl.FRAMEBUFFER,out);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,px);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,null);gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(fb);gl.deleteFramebuffer(out);rbs.forEach(r=>gl.deleteRenderbuffer(r));
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const g=c.getContext('2d'),img=g.createImageData(w,h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const s=((h-1-y)*w+x)*4,d=(y*w+x)*4,a=px[s+3];
      // colours are stored at half strength, and mixed with the clear background at the edges
      for(let k=0;k<3;k++) img.data[d+k]=a?Math.min(255,px[s+k]*590/a):0;
      img.data[d+3]=a;
    }
    g.putImageData(img,0,0);return c.toDataURL('image/png');
  }
  render(items,cam,time,fx={}){
    this.resize();this.stats.draws=this.stats.triangles=0;
    const gl=this.gl,T=this.targets,w=this.canvas.width,h=this.canvas.height;
    const aspect=w/h, ref=1672/941;
    let fov=cam.fov;
    if(aspect<ref) fov=2*Math.atan(Math.tan(fov/2)*ref/aspect);
    const proj=M.perspective(fov,aspect,.3,1600,cam.shift||0), view=M.lookAt(cam.eye,cam.at), vp=M.mul(proj,view);
    this.viewProj=vp;
    this.fitShadow(cam.focus||[0,0,0]);
    // 1. shadows
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.shadowMap.fb);gl.viewport(0,0,this.shadowMap.size,this.shadowMap.size);
    gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.depth.p);gl.uniformMatrix4fv(this.depth.u.uVP,false,this.lightVP);gl.uniform1f(this.depth.u.uTime,time);
    gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.5,3);
    if(this.quality.shadows) this.drawList(this.depth,items,i=>i.cast,frustum(this.lightVP));
    gl.disable(gl.POLYGON_OFFSET_FILL);
    const m=this.main;
    const uniforms=(vpm,eye,mirror)=>{
      gl.useProgram(m.p);
      gl.uniformMatrix4fv(m.u.uVP,false,vpm);gl.uniformMatrix4fv(m.u.uLightVP,false,this.lightVP);
      gl.uniform3fv(m.u.uEye,eye);gl.uniform1f(m.u.uTime,time);
      gl.uniform1f(m.u.uShadowTexel,1/this.shadowMap.size);gl.uniform1f(m.u.uFog,cam.eye[1]>40?.3:1);
      gl.uniform1f(m.u.uMirror,mirror?1:0);gl.uniform1f(m.u.uMirrorOn,this.quality.mirror?1:0);
      gl.uniform2f(m.u.uRes,w,h);gl.uniform2fv(m.u.uFlow,fx.flow||[0,0]);
      if(fx.boats) gl.uniform4fv(m.u['uBoats[0]'],fx.boats);
      gl.uniform1i(m.u.uTex,0);gl.uniform1i(m.u.uShadow,1);gl.uniform1i(m.u.uRefl,2);
      gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.shadowMap.t);
      gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,mirror?this.white:T.mirror.tex);
    };
    const sky=vpm=>{const sk=this.sky;gl.useProgram(sk.p);gl.depthMask(false);gl.disable(gl.DEPTH_TEST);
      gl.uniformMatrix4fv(sk.u.uInv,false,invert(vpm));gl.uniform1f(sk.u.uTime,time);this.fullscreen();
      gl.depthMask(true);gl.enable(gl.DEPTH_TEST);};
    // 2. the world upside down, for the reflections in the river
    if(this.quality.mirror){
      const vpm=M.mul(vp,M.scale(1,-1,1)),eye=[cam.eye[0],-cam.eye[1],cam.eye[2]];
      gl.bindFramebuffer(gl.FRAMEBUFFER,T.mirror.fb);gl.viewport(0,0,T.mirror.w,T.mirror.h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      sky(vpm);uniforms(vpm,eye,true);
      this.drawList(m,items,i=>!i.blend&&!i.water&&!i.dull,frustum(vpm),eye,320);
    }
    // 3. main view
    gl.bindFramebuffer(gl.FRAMEBUFFER,T.scene.ms);gl.viewport(0,0,w,h);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    sky(vp);uniforms(vp,cam.eye,false);
    this.drawList(m,items,i=>!i.blend,frustum(vp),cam.eye);
    gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
    this.drawList(m,items,i=>i.blend,frustum(vp),cam.eye);
    if(fx.particles&&fx.particles.count){
      gl.useProgram(this.part.p);gl.uniformMatrix4fv(this.part.u.uProj,false,proj);gl.uniformMatrix4fv(this.part.u.uView,false,view);
      gl.bindVertexArray(this.partVao);gl.bindBuffer(gl.ARRAY_BUFFER,this.partBuf);
      if(this.partSize!==fx.particles.data.byteLength){this.partSize=fx.particles.data.byteLength;gl.bufferData(gl.ARRAY_BUFFER,this.partSize,gl.DYNAMIC_DRAW);}
      gl.bufferSubData(gl.ARRAY_BUFFER,0,fx.particles.data,0,fx.particles.count*72);
      gl.drawArrays(gl.TRIANGLES,0,fx.particles.count*6);
    }
    gl.depthMask(true);gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,T.scene.ms);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,T.scene.fb);
    gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
    // 4. bloom
    gl.disable(gl.DEPTH_TEST);gl.useProgram(this.blur.p);gl.uniform1i(this.blur.u.uTex,0);gl.activeTexture(gl.TEXTURE0);
    const pass=(src,dst,x,y,cut)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,dst.fb);gl.viewport(0,0,dst.w,dst.h);gl.bindTexture(gl.TEXTURE_2D,src.tex);
      gl.uniform2f(this.blur.u.uStep,x,y);gl.uniform1f(this.blur.u.uCut,cut);this.fullscreen();};
    pass(T.scene,T.a1,1.5/T.a1.w,0,1.08);pass(T.a1,T.b1,0,1.2/T.a1.h,0);
    pass(T.b1,T.a2,1.6/T.a2.w,0,0);pass(T.a2,T.b2,0,1.6/T.a2.h,0);
    // 5. final image
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);gl.useProgram(this.post.p);
    [T.scene,T.b1,T.b2].forEach((t,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t.tex);});
    gl.uniform1i(this.post.u.uTex,0);gl.uniform1i(this.post.u.uB1,1);gl.uniform1i(this.post.u.uB2,2);gl.uniform1f(this.post.u.uBlur,fx.blur||0);this.fullscreen();
    gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,null);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,null);
  }
}
function invert(m){
  const o=new Float32Array(16),[a,b,c,d,e,f,g,h,i,j,k,l,n,p,q,r]=m;
  const s=a*f-b*e,t=a*g-c*e,u=a*h-d*e,v=b*g-c*f,w=b*h-d*f,x=c*h-d*g,y=i*p-j*n,z=i*q-k*n,A=i*r-l*n,B=j*q-k*p,C=j*r-l*p,D=k*r-l*q;
  const det=1/(s*D-t*C+u*B+v*A-w*z+x*y);
  o.set([(f*D-g*C+h*B)*det,(c*C-b*D-d*B)*det,(p*x-q*w+r*v)*det,(k*w-j*x-l*v)*det,
         (g*A-e*D-h*z)*det,(a*D-c*A+d*z)*det,(q*u-n*x-r*t)*det,(i*x-k*u+l*t)*det,
         (e*C-f*A+h*y)*det,(b*A-a*C-d*y)*det,(n*w-p*u+r*s)*det,(j*u-i*w-l*s)*det,
         (f*z-e*B-g*y)*det,(a*B-b*z+c*y)*det,(p*t-n*v-q*s)*det,(i*v-j*t+k*s)*det]);
  return o;
}
