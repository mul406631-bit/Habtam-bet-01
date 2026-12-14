// WebGL2 renderer: painted sunset sky, flowing lava, sun shadows, glossy paint,
// coloured lamps, glowing effects, bloom.
// Colours are kept as square roots (and halved) in the picture buffers, which
// leaves room for lights brighter than white without needing special textures.
const LAMPS=6;
const SUN=(()=>{const v=[-.42,.66,.62],l=Math.hypot(...v);return v.map(x=>x/l)})();

const NOISE=`
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=0.,s=.5;for(int i=0;i<4;i++){a+=noise(p)*s;p=p*2.07+13.1;s*=.5;}return a;}
`;
// colours of the air: used by the sky, by reflections and by the haze in the distance
const SKY=`
const vec3 HAZE=vec3(.74,.20,.18);
vec3 skyBase(vec3 d){
  float h=clamp(d.y,0.,1.);
  vec3 c=mix(vec3(1.20,.40,.10),vec3(.66,.15,.40),smoothstep(.0,.07,h));
  c=mix(c,vec3(.14,.12,.66),smoothstep(.045,.15,h));
  c=mix(c,vec3(.004,.075,.42),smoothstep(.11,.31,h));
  // the low sun behind the course
  float s=max(dot(d,normalize(vec3(-.08,.07,-1.))),0.);
  c+=vec3(1.2,.55,.25)*pow(s,60.)*.75+vec3(.42,.10,.24)*pow(s,10.)*.35;
  return c;
}
`;
const OUT=`vec4 pack(vec3 c){return vec4(sqrt(max(c,0.))*.5,1.);}`;

const MAIN_VS=`#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in vec2 aUv;
layout(location=3) in vec3 aCol; layout(location=4) in vec4 aMat;
uniform mat4 uVP,uModel,uLightVP; uniform float uTime;
out vec3 vW,vN,vCol,vL; out vec2 vUv; out vec4 vMat,vShadow;
void main(){
  vec3 p=aPos;
  // flags wave: aNrm stays, the cloth moves in and out, more towards its free end
  if(abs(aMat.w-8.)<.5){ float a=aMat.y; p.z+=sin(uTime*5.5-p.x*2.2)*.22*a; p.y+=sin(uTime*4.1-p.x*1.7)*.06*a; }
  vec4 w=uModel*vec4(p,1.);
  vW=w.xyz; vL=aPos; vN=normalize(mat3(uModel)*aNrm); vUv=aUv; vCol=aCol; vMat=aMat;
  vShadow=uLightVP*(w+vec4(vN*.035,0.));
  gl_Position=uVP*w;
}`;

const MAIN_FS=`#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vW,vN,vCol,vL; in vec2 vUv; in vec4 vMat,vShadow;
uniform vec3 uEye; uniform float uTime,uGlow,uShadowTexel,uChar;
uniform sampler2D uAtlas; uniform sampler2DShadow uShadow;
uniform vec4 uLampPos[${LAMPS}]; uniform vec3 uLampCol[${LAMPS}];
out vec4 o;
${NOISE}${SKY}${OUT}
float shadow(){
  vec3 s=vShadow.xyz/vShadow.w*.5+.5;
  if(any(lessThan(s,vec3(0.)))||any(greaterThan(s,vec3(1.)))) return 1.;
  s.z-=.0012; float t=uShadowTexel,a=0.;
  a+=texture(uShadow,s+vec3(-t,-t*.5,0.)); a+=texture(uShadow,s+vec3(t*.5,-t,0.));
  a+=texture(uShadow,s+vec3(t,t*.5,0.)); a+=texture(uShadow,s+vec3(-t*.5,t,0.));
  return a*.25;
}
vec3 envColor(vec3 r){
  if(r.y>0.) return skyBase(r)+vec3(.9,.75,.9)*smoothstep(.55,.75,fbm(r.xz/(r.y+.25)*2.2))*.35;
  return mix(vec3(1.1,.38,.04),vec3(.16,.035,.05),clamp(-r.y*1.5,0.,1.));
}
void main(){
  int kind=int(vMat.w+.5);
  vec3 N=normalize(vN), E=normalize(uEye-vW);
  vec3 base=vCol; float shine=vMat.x, gloss=vMat.y, emit=vMat.z*uGlow;
  if(kind==5){ o=pack(base*base*emit); return; }
  if(kind==6||kind==8){
    vec4 t=texture(uAtlas,vUv); if(t.a<.45) discard;
    base*=t.rgb;
    if(kind==8){ gloss=12.; shine=.03; }
  }
  if(dot(N,E)<0.) N=-N;
  vec3 extra=vec3(0.);
  if(uChar>0.){float burn=clamp(uChar*(.55+noise(vL.xy*3.+vL.z*2.)),0.,.9);base*=1.-burn;shine*=1.-burn;emit*=1.-uChar;}
  if(kind==3){
    // yellow and black warning stripes, scratched at the edges
    float s=(vUv.x+vUv.y)*1.05, w=fwidth(s)*1.2;
    float yellow=smoothstep(.5-w,.5+w,abs(fract(s)-.5)*2.);
    float wear=noise(vUv*7.)*.6+noise(vUv*23.)*.4;
    base=mix(vec3(.075,.065,.08),vCol*(.86+.28*wear),yellow);
    base=mix(base,vec3(.28,.2,.17),smoothstep(.72,.86,wear)*.6);
  } else if(kind==7){
    // deck plates: seams, rivets, scuffs
    vec2 g=vUv*.82, f=abs(fract(g)-.5); vec2 id=floor(g);
    float seam=smoothstep(.455,.485,max(f.x,f.y));
    float rivet=1.-smoothstep(.028,.045,length(f-.39));
    float wear=noise(vUv*2.3)*.55+noise(vUv*9.)*.3+noise(vUv*31.)*.15;
    base=vCol*(.72+.34*hash(id))*(.68+.65*wear);
    base=mix(base,base*.35,seam); base=mix(base,vCol*1.7,rivet*.7);
    shine*=(1.-seam)*(.5+wear);
  } else if(kind==4){
    // rock: layers and blotches, glowing cracks close to the lava
    float n=noise(vW.xy*.9+vW.z*.37)*.55+noise(vW.zy*2.6+vW.x*1.9)*.3+noise(vW.xz*6.+vW.y*5.)*.15;
    float band=noise(vec2(vW.y*2.1,vW.x*.12+vW.z*.1));
    base=vCol*(.5+.75*n)*(.8+.4*band);
    float low=smoothstep(2.6,.1,vW.y);
    float crack=smoothstep(.045,.0,abs(noise(vW.xy*1.6+vW.z*1.3)-.5))*low;
    extra=vec3(2.1,.55,.04)*crack+vec3(.9,.16,.01)*pow(low,3.)*.8;
    N=normalize(N+(vec3(noise(vW.xy*3.),noise(vW.yz*3.),noise(vW.zx*3.))-.5)*.7);
  } else if(kind==2){
    float wear=noise(vL.xy*6.+vL.z*4.)*.6+noise(vL.zy*19.)*.4; base*=.78+.44*wear;
  }
  vec3 albedo=base*base;
  float raw=dot(N,SUNDIR), ndl=max(raw,0.), sh=shadow();
  vec3 amb=mix(vec3(.34,.12,.10),vec3(.28,.30,.66),N.y*.5+.5);
  vec3 col=albedo*(amb*.95+vec3(1.45,1.12,.88)*ndl*sh);
  // light thrown up by the lava
  float up=clamp(.45-N.y*.65,0.,1.);
  col+=(albedo+.012)*vec3(2.3,.62,.07)*up*exp(-max(vW.y,0.)*.17);
  // coloured light from the sky around the edges
  float facing=clamp(dot(N,E),0.,1.), rim=pow(1.-facing,3.2);
  col+=(albedo*.8+.025)*mix(vec3(1.5,.45,.2),vec3(.45,.35,1.3),N.y*.5+.5)*rim*.55;
  vec3 H=normalize(SUNDIR+E);
  col+=vec3(1.,.86,.7)*pow(max(dot(N,H),0.),gloss)*shine*sh*1.7;
  vec3 R=reflect(-E,N);
  if(kind==1){
    // car paint under a clear glossy coat
    col+=envColor(R)*(.045+.62*pow(1.-facing,3.5))*(.35+.65*shine);
    col+=vec3(1.,.95,.9)*pow(max(dot(N,H),0.),220.)*sh*2.2*shine;
  } else if(kind==9){
    col=col*.25+envColor(R)*(.22+.7*pow(1.-facing,2.5))*vec3(.75,.85,1.1);
    col+=vec3(1.)*pow(max(dot(N,H),0.),300.)*2.5;
  } else if(kind==2){
    col=mix(col,envColor(R)*(base*1.8+.12),clamp(shine*(.35+.65*rim),0.,1.));
  }
  for(int i=0;i<${LAMPS};i++){
    vec3 d=uLampPos[i].xyz-vW; float r=uLampPos[i].w; if(r<=0.) continue;
    float l=length(d), f=clamp(1.-l/r,0.,1.); if(f<=0.) continue; d/=l;
    col+=uLampCol[i]*f*f*((albedo+.02)*max(dot(N,d)*.8+.2,0.)+pow(max(dot(R,d),0.),24.)*shine*.5);
  }
  col+=albedo*emit+extra;
  // haze that grows with distance, warmer low down
  float dist=length(vW-uEye), fog=1.-exp(-max(dist-28.,0.)*.0092);
  vec3 air=mix(HAZE,vec3(.10,.09,.40),smoothstep(.5,12.,vW.y));
  col=mix(col,air,clamp(fog,0.,.80)*(kind==6?.4:1.));
  o=pack(col);
}`;

const DEPTH_VS=`#version 300 es
precision highp float; layout(location=0) in vec3 aPos; uniform mat4 uVP,uModel;
void main(){gl_Position=uVP*(uModel*vec4(aPos,1.));}`;
const DEPTH_FS=`#version 300 es
precision highp float; out vec4 o; void main(){o=vec4(1.);}`;

const QUAD_VS=`#version 300 es
out vec2 vUv; void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vUv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;

const SKY_FS=`#version 300 es
precision highp float; in vec2 vUv; uniform mat4 uInv; uniform float uTime; out vec4 o;
${NOISE}${SKY}${OUT}
// far rock ridges standing against the sky
float ridge(float a,float seed,float base,float amp){
  float n=noise(vec2(a*9.+seed,seed))*.55+noise(vec2(a*27.,seed*2.))*.3+noise(vec2(a*80.,seed*3.))*.15;
  float step1=floor(n*7.)/7.;
  return base+amp*mix(n,step1,.65);
}
void main(){
  vec4 a=uInv*vec4(vUv*2.-1.,-1.,1.), b=uInv*vec4(vUv*2.-1.,1.,1.);
  vec3 d=normalize(b.xyz/b.w-a.xyz/a.w);
  vec3 c=skyBase(d);
  // heaped clouds, lit pink and gold from below
  vec2 p=vec2(atan(d.x,-d.z)*3.6+uTime*.004,d.y*12.5);
  float f=fbm(p)+.28*fbm(p*3.1)-.12, f2=fbm(p+vec2(.05,-.22))+.28*fbm((p+vec2(.05,-.22))*3.1)-.12;
  float cl=smoothstep(.53,.64,f)*smoothstep(.03,.09,d.y)*(1.-smoothstep(.34,.6,d.y)*.45);
  vec3 lit=mix(vec3(1.45,.58,.40),vec3(.78,.50,1.05),smoothstep(.08,.27,d.y));
  vec3 dark=mix(vec3(.40,.07,.32),vec3(.09,.07,.40),smoothstep(.07,.27,d.y));
  c=mix(c,mix(dark,lit,clamp((f-f2)*5.5+.28,0.,1.)),cl*.96);
  // thin bright streaks
  float st=smoothstep(.58,.9,fbm(vec2(p.x*.7,p.y*4.5)+7.))*smoothstep(.05,.14,d.y)*(1.-smoothstep(.2,.34,d.y));
  c+=vec3(.9,.35,.55)*st*.16;
  float az=atan(d.x,-d.z);
  float r1=ridge(az,3.1,-.004,.085*(.35+smoothstep(.05,.6,abs(az+.05))));
  float r2=ridge(az,11.7,-.012,.052*(.4+smoothstep(.05,.5,abs(az+.05))));
  if(d.y<r1) c=mix(vec3(.40,.13,.33),vec3(.78,.24,.22),smoothstep(r1-.05,-.01,d.y))*(.85+.3*noise(vec2(az*60.,d.y*90.)));
  if(d.y<r2) c=mix(vec3(.22,.055,.17),vec3(.82,.23,.09),smoothstep(r2-.035,-.015,d.y))*(.8+.4*noise(vec2(az*90.,d.y*140.)));
  o=pack(c);
}`;

const LAVA_VS=`#version 300 es
precision highp float; layout(location=0) in vec3 aPos; uniform mat4 uVP; uniform float uAt; out vec3 vW;
void main(){vW=aPos+vec3(uAt,0.,0.);gl_Position=uVP*vec4(vW,1.);}`;
const LAVA_FS=`#version 300 es
precision highp float; in vec3 vW; uniform float uTime; uniform vec3 uEye; uniform vec2 uFlow; out vec4 o;
${NOISE}${SKY}${OUT}
// distance to the border between neighbouring plates of crust
vec2 plates(vec2 p){
  vec2 i=floor(p),f=fract(p); float a=8.,b=8.,id=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec2 g=vec2(x,y), c=g+vec2(hash(i+g),hash(i+g+37.2))*.8+.1-f; float d=dot(c,c);
    if(d<a){b=a;a=d;id=hash(i+g+5.3);} else b=min(b,d);
  }
  return vec2(sqrt(b)-sqrt(a),id);
}
void main(){
  vec2 p=(vW.xz+uFlow)*.34;
  float t=uTime*.11;
  vec2 warp=vec2(fbm(p*.9+vec2(t,0.)),fbm(p*.9+vec2(5.2,-t)))-.5;
  vec2 q=p+warp*2.1+vec2(t*.45,t*.2);
  float dist=length(vW-uEye);
  vec2 pl=plates(q*1.05);
  float swirl=fbm(q*1.7-vec2(t*.8,0.)), fine=noise(q*7.+t*3.);
  // crust: dark plates with white-hot seams between them
  float island=smoothstep(.36,.56,fbm(p*.55+warp+3.7)+(pl.y-.5)*.28);
  float seam=1.-smoothstep(.02,.2+.12*swirl,pl.x);
  vec3 molten=mix(vec3(.62,.035,.003),vec3(1.7,.32,.008),smoothstep(.32,.70,swirl));
  molten=mix(molten,vec3(2.7,1.30,.12),smoothstep(.64,.85,swirl+fine*.12));
  vec3 crust=mix(vec3(.055,.012,.012),vec3(.30,.030,.008),smoothstep(.4,.8,fine*.6+swirl*.5));
  vec3 c=mix(molten,crust,island*smoothstep(.05,.24,pl.x));
  c+=vec3(2.6,1.05,.08)*seam*island*(.55+.45*sin(uTime*1.3+pl.y*40.))*(1.-smoothstep(30.,80.,dist));
  c=mix(c,vec3(1.45,.34,.03),smoothstep(35.,110.,dist)*.65);
  float fog=1.-exp(-max(dist-38.,0.)*.0105);
  c=mix(c,vec3(1.05,.36,.18),clamp(fog,0.,.88));
  o=pack(c);
}`;

// glows (0), laser beams (1), flames (2), falling lava (3), rotor blur (4), smoke (5), pit fire (6)
const FX_VS=`#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec2 aUv; layout(location=2) in vec4 aCol; layout(location=3) in float aKind;
uniform mat4 uVP; out vec2 vUv; out vec4 vCol; out float vKind;
void main(){vUv=aUv;vCol=aCol;vKind=aKind;gl_Position=uVP*vec4(aPos,1.);}`;
const FX_FS=`#version 300 es
precision highp float; in vec2 vUv; in vec4 vCol; in float vKind; uniform float uTime; out vec4 o;
${NOISE}
void main(){
  int k=int(vKind+.5); vec3 c=vec3(0.);
  float seed=vCol.a;
  if(k==0){ float r=length(vUv*2.-1.); float a=max(1.-r,0.); c=vCol.rgb*(a*a*.85+pow(a,7.)*.8); }
  else if(k==1){
    float y=abs(vUv.y*2.-1.), run=.8+.35*noise(vec2(vUv.x*14.-uTime*22.,seed*9.));
    float ends=smoothstep(0.,.03,vUv.x)*smoothstep(1.,.97,vUv.x);
    c=(vCol.rgb*(exp(-y*y*7.)*.8*run)+vec3(1.,.82,.8)*exp(-y*y*60.)*.9)*ends*(1.-smoothstep(.8,1.,y));
  } else if(k==2){
    float u=vUv.x, v=vUv.y*2.-1.;
    float n=noise(vec2(u*5.-uTime*7.+seed*13.,v*2.2+seed))*.65+noise(vec2(u*13.-uTime*13.,v*5.-seed))*.35;
    float width=(1.-u*.82)*smoothstep(0.,.12,u+.04);
    float body=smoothstep(width,width*.25,abs(v+(n-.5)*.75*u));
    float fade=pow(max(1.-u,0.),.85)*smoothstep(.22,.55,n+(1.-u)*.55);
    c=vCol.rgb*body*fade*1.15+mix(vec3(1.),vCol.rgb,.25)*pow(max(1.-abs(v)/max(width*.55,.01),0.),2.)*pow(max(1.-u*1.35,0.),2.);
  } else if(k==3){
    float v=vUv.y*2.-1.;
    float n=noise(vec2(vUv.y*9.+seed*7.,vUv.x*3.-uTime*1.5))*.6+noise(vec2(vUv.y*23.,vUv.x*9.-uTime*2.6))*.4;
    float edge=smoothstep(1.,.35,abs(v)+(n-.5)*.7);
    c=vCol.rgb*edge*(.35+smoothstep(.35,.85,n)*1.1)*smoothstep(0.,.05,vUv.x);
  } else if(k==4){
    vec2 p=vUv*2.-1.; float r=length(p); if(r>1.) discard;
    float blade=pow(abs(cos(atan(p.y,p.x)-uTime*31.+seed*6.)),18.);
    c=vCol.rgb*(.1+blade*.55+smoothstep(.9,.97,r)*.18)*smoothstep(1.,.9,r)*smoothstep(.06,.14,r);
  } else if(k==5){
    float r=length(vUv*2.-1.), n=noise(vUv*3.5+seed*9.)*.65+noise(vUv*9.-seed*4.)*.35;
    float a=smoothstep(1.,.25,r+(n-.5)*.7)*vCol.g;
    vec3 s=mix(vec3(.055,.035,.045),vec3(.45,.25,.20),vCol.r)*(.75+.5*n);
    o=vec4(sqrt(s)*.5*a,a); return;
  } else if(k==6){
    // thick fire that covers what is behind it, so it stands out against the lava
    float u=vUv.x, v=vUv.y*2.-1.;
    float n=noise(vec2(u*6.-uTime*6.+seed*13.,v*2.5+seed))*.6+noise(vec2(u*14.-uTime*11.,v*6.-seed))*.4;
    float width=(1.-u*.75)*smoothstep(0.,.15,u+.05);
    float body=smoothstep(width,width*.45,abs(v+(n-.5)*1.15*u));
    float a=body*smoothstep(.3,.62,n+(1.-u)*.7)*(1.-smoothstep(.8,1.,u))*.95;
    float heat=clamp((1.-u)*1.15-abs(v)*.55+(n-.5)*.7,0.,1.);
    vec3 f=mix(vec3(.42,.015,.0),vec3(1.35,.17,.0),smoothstep(.05,.5,heat));
    f=mix(f,vec3(2.0,1.35,.18),smoothstep(.55,.95,heat));
    o=vec4(f*vCol.rgb*.5*a,a); return;
  }
  o=vec4(c*.5,0.);
}`;

const BLUR_FS=`#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uTex; uniform vec2 uStep; uniform float uCut; out vec4 o;
vec3 s(vec2 u){vec3 c=texture(uTex,u).rgb*2.; if(uCut>0.){float l=max(c.r,max(c.g,c.b)); c*=max(l-uCut,0.)/max(l,.001);} return c;}
void main(){
  vec3 c=s(vUv)*.227;
  c+=(s(vUv+uStep*1.385)+s(vUv-uStep*1.385))*.316;
  c+=(s(vUv+uStep*3.23)+s(vUv-uStep*3.23))*.070;
  o=vec4(c*.5,1.);
}`;

const POST_FS=`#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uTex,uB1,uB2; uniform float uBloom; out vec4 o;
void main(){
  vec3 c=texture(uTex,vUv).rgb*2.;
  c+=(texture(uB1,vUv).rgb*2.*.42+texture(uB2,vUv).rgb*2.*.55)*uBloom;
  // roll off the brightest parts instead of clipping them
  c=mix(c,vec3(.76)+(1.-exp(-max(c-.76,0.)/.30))*.24,step(.76,c));
  float l=dot(c,vec3(.299,.587,.114));
  c=mix(vec3(l),c,1.16);
  c=mix(c,c*c*(3.-2.*c),.20);
  vec2 q=vUv-.5; c*=1.-dot(q,q)*.34;
  o=vec4(c,1.);
}`;

const TIERS=[
  {dpr:2,pixels:2300000,msaa:4,shadow:2048,bloom:true},
  {dpr:1.5,pixels:1500000,msaa:4,shadow:1024,bloom:true},
  {dpr:1.15,pixels:900000,msaa:2,shadow:1024,bloom:true},
  {dpr:.85,pixels:500000,msaa:0,shadow:512,bloom:false}];

class Renderer{
  constructor(canvas){
    this.canvas=canvas;
    const gl=this.gl=canvas.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'});
    if(!gl) throw new Error('WebGL2');
    const prog=(vs,fs)=>{const p=gl.createProgram();
      for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const s=gl.createShader(type);
        gl.shaderSource(s,src.replace(/SUNDIR/g,`vec3(${SUN.map(v=>v.toFixed(5)).join(',')})`));gl.compileShader(s);
        if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));gl.attachShader(p,s);}
      gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u={};for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){const n=gl.getActiveUniform(p,i).name;u[n.replace('[0]','')]=gl.getUniformLocation(p,n);}
      return {p,u};};
    this.main=prog(MAIN_VS,MAIN_FS);this.depth=prog(DEPTH_VS,DEPTH_FS);this.sky=prog(QUAD_VS,SKY_FS);this.lava=prog(LAVA_VS,LAVA_FS);
    this.fxp=prog(FX_VS,FX_FS);this.blur=prog(QUAD_VS,BLUR_FS);this.post=prog(QUAD_VS,POST_FS);
    this.empty=gl.createVertexArray();
    // the lava lake: one big flat sheet at height zero
    const L=420;this.lavaVao=gl.createVertexArray();gl.bindVertexArray(this.lavaVao);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-L,0,L, L,0,L, L,0,-L, -L,0,L, L,0,-L, -L,0,-L]),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
    // moving effects, rebuilt every frame
    this.fxVao=gl.createVertexArray();this.fxBuf=gl.createBuffer();gl.bindVertexArray(this.fxVao);gl.bindBuffer(gl.ARRAY_BUFFER,this.fxBuf);
    for(const [loc,size,off] of [[0,3,0],[1,2,3],[2,4,5],[3,1,9]]){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,40,off*4);}
    gl.bindVertexArray(null);
    this.noLamps=new Float32Array(LAMPS*4);this.noCols=new Float32Array(LAMPS*3);
    this.stats={draws:0,triangles:0,width:0,height:0};
    const phone=Math.min(screen.width,screen.height)<700;
    this.startTier=phone?1:0;this.tier=-1;this.setTier(this.startTier);
  }
  // copy a mesh to the graphics card
  mesh(b){
    const gl=this.gl,vao=gl.createVertexArray();gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(b.v),gl.STATIC_DRAW);
    for(const [loc,size,off] of [[0,3,0],[1,3,3],[2,2,6],[3,3,8],[4,4,11]]){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,60,off*4);}
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(b.i),gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return {vao,count:b.i.length,model:M.id(),glow:1,cast:true,hidden:false};
  }
  texture(canvas){
    const gl=this.gl,t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas);gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    const a=gl.getExtension('EXT_texture_filter_anisotropic');if(a)gl.texParameterf(gl.TEXTURE_2D,a.TEXTURE_MAX_ANISOTROPY_EXT,4);
    this.atlas=t;return t;
  }
  setTier(n){
    n=Math.max(0,Math.min(TIERS.length-1,n));if(n===this.tier) return;
    this.tier=n;this.q=TIERS[n];this.targets=null;
    const gl=this.gl,s=this.q.shadow;
    if(this.shadowTex){gl.deleteTexture(this.shadowTex);gl.deleteFramebuffer(this.shadowFb);}
    this.shadowTex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.shadowTex);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,s,s);
    for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
    this.shadowFb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,this.shadowFb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,this.shadowTex,0);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  }
  resize(){
    const gl=this.gl,c=this.canvas,cw=Math.max(1,c.clientWidth),ch=Math.max(1,c.clientHeight);
    let s=Math.min(window.devicePixelRatio||1,this.q.dpr);s=Math.min(s,Math.sqrt(this.q.pixels/(cw*ch)));
    const w=Math.max(2,Math.round(cw*s)),h=Math.max(2,Math.round(ch*s));
    if(this.targets&&this.targets.w===w&&this.targets.h===h) return;
    if(this.targets) this.free(this.targets);
    c.width=w;c.height=h;
    const target=(w,h)=>{const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,w,h);
      for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
      const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);return {tex,fb,w,h};};
    const t={w,h,scene:target(w,h),buffers:[]};
    const samples=Math.min(this.q.msaa,gl.getParameter(gl.MAX_SAMPLES));
    t.ms=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,t.ms);
    for(const [attach,format] of [[gl.COLOR_ATTACHMENT0,gl.RGBA8],[gl.DEPTH_ATTACHMENT,gl.DEPTH_COMPONENT24]]){
      const rb=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,rb);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,samples,format,w,h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,attach,gl.RENDERBUFFER,rb);t.buffers.push(rb);}
    const half=(d)=>[target(Math.max(1,w>>d),Math.max(1,h>>d)),target(Math.max(1,w>>d),Math.max(1,h>>d))];
    t.b1=half(2);t.b2=half(3);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    this.targets=t;this.stats.width=w;this.stats.height=h;
  }
  free(t){const gl=this.gl;for(const x of [t.scene,...t.b1,...t.b2]){gl.deleteTexture(x.tex);gl.deleteFramebuffer(x.fb);}t.buffers.forEach(r=>gl.deleteRenderbuffer(r));gl.deleteFramebuffer(t.ms);}
  // the camera, kept framed like the reference picture on screens of any shape
  matrices(cam){
    const aspect=this.canvas.width/this.canvas.height,k=Math.min(1,aspect/View.ASPECT);
    const fov=2*Math.atan(Math.tan(cam.fov/2)/k);
    const view=M.lookAt(cam.eye,cam.at),proj=M.perspective(fov,aspect,.2,900,cam.shift*k);
    return M.mul(proj,view);
  }
  render(items,cam,time,fx){
    this.resize();
    const gl=this.gl,t=this.targets,st=this.stats;st.draws=0;st.triangles=0;
    const vp=this.viewProj=this.matrices(cam);
    const draw=(it,p)=>{gl.uniformMatrix4fv(p.u.uModel,false,it.model);if(p.u.uGlow)gl.uniform1f(p.u.uGlow,it.glow);if(p.u.uChar)gl.uniform1f(p.u.uChar,it.char||0);
      gl.bindVertexArray(it.vao);gl.drawElements(gl.TRIANGLES,it.count,gl.UNSIGNED_INT,0);st.draws++;st.triangles+=it.count/3;};
    // shadows
    const mid=cam.focus||[0,3,-18];
    const light=M.mul(M.ortho(-20,20,-20,20,1,90),M.lookAt(V.add(mid,V.mul(SUN,45)),mid));
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.shadowFb);gl.viewport(0,0,this.q.shadow,this.q.shadow);
    gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.depth.p);gl.uniformMatrix4fv(this.depth.u.uVP,false,light);
    for(const it of items) if(!it.hidden&&it.cast) draw(it,this.depth);
    // scene
    gl.bindFramebuffer(gl.FRAMEBUFFER,t.ms);gl.viewport(0,0,t.w,t.h);gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);gl.depthMask(false);
    gl.useProgram(this.sky.p);gl.uniformMatrix4fv(this.sky.u.uInv,false,invert(vp));gl.uniform1f(this.sky.u.uTime,time);
    gl.bindVertexArray(this.empty);gl.drawArrays(gl.TRIANGLES,0,3);
    gl.enable(gl.DEPTH_TEST);gl.depthMask(true);
    gl.useProgram(this.main.p);const u=this.main.u;
    gl.uniformMatrix4fv(u.uVP,false,vp);gl.uniformMatrix4fv(u.uLightVP,false,light);gl.uniform3fv(u.uEye,cam.eye);gl.uniform1f(u.uTime,time);
    gl.uniform1f(u.uShadowTexel,1.1/this.q.shadow);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.atlas);gl.uniform1i(u.uAtlas,0);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.shadowTex);gl.uniform1i(u.uShadow,1);
    gl.uniform4fv(u.uLampPos,fx.lamps||this.noLamps);gl.uniform3fv(u.uLampCol,fx.lampColors||this.noCols);
    for(const it of items) if(!it.hidden) draw(it,this.main);
    // the lava is drawn after the solid things, so hidden parts cost nothing
    gl.useProgram(this.lava.p);gl.uniformMatrix4fv(this.lava.u.uVP,false,vp);gl.uniform1f(this.lava.u.uTime,time);gl.uniform3fv(this.lava.u.uEye,cam.eye);
    gl.uniform2fv(this.lava.u.uFlow,fx.flow||[0,0]);gl.uniform1f(this.lava.u.uAt,cam.eye[0]);gl.bindVertexArray(this.lavaVao);gl.drawArrays(gl.TRIANGLES,0,6);
    // glowing effects, added on top
    if(fx.quads&&(fx.quads.count||fx.quads.smokeCount)){
      const n=fx.quads.count,m=fx.quads.smokeCount;
      gl.enable(gl.BLEND);gl.depthMask(false);
      gl.useProgram(this.fxp.p);gl.uniformMatrix4fv(this.fxp.u.uVP,false,vp);gl.uniform1f(this.fxp.u.uTime,time);
      gl.bindVertexArray(this.fxVao);gl.bindBuffer(gl.ARRAY_BUFFER,this.fxBuf);
      gl.bufferData(gl.ARRAY_BUFFER,fx.quads.data.subarray(0,(n+m)*60),gl.DYNAMIC_DRAW);
      if(m){gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.drawArrays(gl.TRIANGLES,n*6,m*6);st.draws++;}
      gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.drawArrays(gl.TRIANGLES,0,n*6);st.draws++;
      gl.disable(gl.BLEND);gl.depthMask(true);
    }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,t.ms);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,t.scene.fb);
    gl.blitFramebuffer(0,0,t.w,t.h,0,0,t.w,t.h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
    // bloom: a soft halo around everything bright
    gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(this.empty);
    if(this.q.bloom){
      gl.useProgram(this.blur.p);gl.activeTexture(gl.TEXTURE0);gl.uniform1i(this.blur.u.uTex,0);
      const pass=(src,dst,dx,dy,cut)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,dst.fb);gl.viewport(0,0,dst.w,dst.h);gl.bindTexture(gl.TEXTURE_2D,src.tex);
        gl.uniform2f(this.blur.u.uStep,dx/dst.w,dy/dst.h);gl.uniform1f(this.blur.u.uCut,cut);gl.drawArrays(gl.TRIANGLES,0,3);};
      pass(t.scene,t.b1[0],1,0,1.02);pass(t.b1[0],t.b1[1],0,1,0);pass(t.b1[1],t.b1[0],1.6,0,0);pass(t.b1[0],t.b1[1],0,1.6,0);
      pass(t.b1[1],t.b2[0],1.5,0,0);pass(t.b2[0],t.b2[1],0,2,0);pass(t.b2[1],t.b2[0],2.5,0,0);pass(t.b2[0],t.b2[1],0,2.5,0);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,t.w,t.h);gl.useProgram(this.post.p);
    [t.scene,t.b1[1],t.b2[1]].forEach((x,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,x.tex);});
    gl.uniform1i(this.post.u.uTex,0);gl.uniform1i(this.post.u.uB1,1);gl.uniform1i(this.post.u.uB2,2);gl.uniform1f(this.post.u.uBloom,this.q.bloom?1:0);
    gl.drawArrays(gl.TRIANGLES,0,3);
    // free the shadow texture unit so it is never read while being drawn
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,null);gl.bindVertexArray(null);
  }
}
function invert(m){
  const [a00,a01,a02,a03,a10,a11,a12,a13,a20,a21,a22,a23,a30,a31,a32,a33]=m;
  const b00=a00*a11-a01*a10,b01=a00*a12-a02*a10,b02=a00*a13-a03*a10,b03=a01*a12-a02*a11,b04=a01*a13-a03*a11,b05=a02*a13-a03*a12,
    b06=a20*a31-a21*a30,b07=a20*a32-a22*a30,b08=a20*a33-a23*a30,b09=a21*a32-a22*a31,b10=a21*a33-a23*a31,b11=a22*a33-a23*a32;
  const d=1/(b00*b11-b01*b10+b02*b09+b03*b08-b04*b07+b05*b06);
  return new Float32Array([
    (a11*b11-a12*b10+a13*b09)*d,(a02*b10-a01*b11-a03*b09)*d,(a31*b05-a32*b04+a33*b03)*d,(a22*b04-a21*b05-a23*b03)*d,
    (a12*b08-a10*b11-a13*b07)*d,(a00*b11-a02*b08+a03*b07)*d,(a32*b02-a30*b05-a33*b01)*d,(a20*b05-a22*b02+a23*b01)*d,
    (a10*b10-a11*b08+a13*b06)*d,(a01*b08-a00*b10-a03*b06)*d,(a30*b04-a31*b02+a33*b00)*d,(a21*b02-a20*b04-a23*b00)*d,
    (a11*b07-a10*b09-a12*b06)*d,(a00*b09-a01*b07+a02*b06)*d,(a31*b01-a30*b03-a32*b00)*d,(a20*b03-a21*b01+a22*b00)*d]);
}
