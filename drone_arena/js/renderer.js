// WebGL2 renderer for a night arena: glossy floor with reflections, coloured lamps,
// one overhead light with soft shadows, neon bloom, light trails and glow sprites.
const KEY = (()=>{const v=[-0.38,0.84,0.34],l=Math.hypot(...v);return v.map(x=>x/l)})();
const LAMPS = 16;            // coloured lamps that light the floor and the drones

const COMMON = `
precision highp float;
vec3 toLin(vec3 c){return c*c;}
float sq(float x){return x*x;}   // pow() of a negative number is not defined
// a hash that stays smooth far from the origin, also on phone graphics chips
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){return noise(p)*.55+noise(mat2(.80,.60,-.60,.80)*p*2.3+7.1)*.30+noise(p*5.1+3.7)*.15;}
// colour of the haze that fills the hall
const vec3 HAZE=vec3(.018,.010,.105);
`;

const VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in vec2 aUv;
layout(location=3) in vec3 aCol; layout(location=4) in vec4 aMat;
uniform mat4 uVP,uModel,uLightVP;
out vec3 vW,vN,vL,vCol; out vec2 vUv; out vec4 vMat,vShadow;
void main(){
  vec4 w=uModel*vec4(aPos,1.);
  vW=w.xyz; vN=mat3(uModel)*aNrm; vL=aPos; vUv=aUv; vCol=aCol; vMat=aMat;
  vShadow=uLightVP*vec4(w.xyz+normalize(vN)*.03,1.);
  gl_Position=uVP*w;
}`;

const FS = `#version 300 es
${COMMON}
precision highp sampler2DShadow;
in vec3 vW,vN,vL,vCol; in vec2 vUv; in vec4 vMat,vShadow;
uniform sampler2D uTex,uRefl; uniform sampler2DShadow uShadow;
uniform vec3 uEye; uniform float uTime,uGlow,uShadowTexel,uTint,uMirror,uMirrorOn,uAlpha; uniform vec2 uRes;
uniform vec4 uLamp[${LAMPS}]; uniform vec3 uLampCol[${LAMPS}];
out vec4 o;
vec4 pack(vec3 c,float a){return vec4(sqrt(max(c,0.))*.5,a);}
float shadow(){
  vec3 s=vShadow.xyz/vShadow.w*.5+.5;
  if(s.x<0.||s.x>1.||s.y<0.||s.y>1.||s.z>1.) return 1.;
  float a=0.; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++) a+=texture(uShadow,vec3(s.xy+vec2(x,y)*uShadowTexel*1.7,s.z-.0012));
  return a/9.;
}
// what a shiny surface sees: dark hall, rows of coloured lights and overhead panels
vec3 envColor(vec3 r){
  if(r.y<0.) return mix(vec3(.050,.030,.150),vec3(.006,.004,.020),clamp(-r.y*2.5,0.,1.));
  vec3 c=mix(vec3(.080,.050,.300),vec3(.006,.006,.050),clamp(r.y*1.5,0.,1.));
  float a=atan(r.z,r.x);
  c+=mix(vec3(.12,.50,1.3),vec3(1.1,.12,.75),.5+.5*sin(a*3.+1.))*exp(-sq((r.y-.14)/.07))*(.85+.15*sin(a*7.));
  c+=vec3(1.5,1.7,2.4)*smoothstep(.84,.97,r.y);
  c+=vec3(.8,.85,1.3)*exp(-sq((r.y-.48)/.035))*smoothstep(.1,.9,sin(a*5.+.7));
  return c;
}
// light from the coloured lamps
vec3 lamps(vec3 p,vec3 N,float wrapAround){
  vec3 sum=vec3(0.);
  for(int i=0;i<${LAMPS};i++){
    vec4 l=uLamp[i]; if(l.w<=0.) continue;
    vec3 d=l.xyz-p; float r=length(d)/l.w; if(r>=1.) continue;
    float fall=(1.-r)*(1.-r)/(1.+r*r*6.);
    sum+=uLampCol[i]*fall*clamp((dot(N,normalize(d))+wrapAround)/(1.+wrapAround),0.,1.);
  }
  return sum;
}
vec3 haze(vec3 c){
  float d=length(vW-uEye);
  return mix(c,HAZE,clamp((1.-exp(-max(d-45.,0.)*.0075))*.72,0.,1.));
}
vec3 mirrorAt(vec2 u){vec3 c=texture(uRefl,clamp(u,.002,.998)).rgb*2.; return c*c;}
// polished, worn concrete with puddles that mirror the arena
vec3 floorColor(){
  vec2 p=vW.xz;
  vec3 toEye=uEye-vW; float dist=length(toEye); vec3 E=toEye/dist;
  float fine=clamp(1.-dist/90.,0.,1.);
  float big=fbm(p*.13), mid=fbm(p*.62+11.), grit=noise(p*7.3);
  float wet=smoothstep(.42,.72,fbm(p*.085+4.2)*.8+noise(p*.5)*.2);
  // cracks and slab joints
  float c1=abs(fbm(p*.33+vec2(noise(p*1.3),noise(p*1.3+5.))*.45)-.5);
  float crack=smoothstep(.011,.0,c1)*fine*step(.45,noise(p*.07+2.));
  vec2 slab=abs(fract(p/vec2(9.,7.)+.5)-.5)*vec2(9.,7.);
  float joint=smoothstep(.07,.0,min(slab.x,slab.y))*clamp(1.-dist/60.,0.,1.);
  vec3 albedo=mix(vec3(.018,.015,.040),vec3(.070,.056,.115),big*.65+mid*.35);
  albedo*=.80+.40*mix(.5,grit,fine);
  albedo*=1.-crack*.45-joint*.35;
  albedo*=1.-wet*.45;
  float sh=shadow();
  vec3 col=albedo*(vec3(.24,.20,.60)+vec3(.62,.66,1.05)*KEYDIR.y*sh);
  col+=(albedo*2.4+.006)*lamps(vW,vec3(0.,1.,0.),.35)*(.55+.45*sh);
  // reflection, smeared towards the viewer as on a real wet floor
  vec2 rough=vec2(noise(p*1.9)-.5,noise(p*1.9+17.)-.5)*(1.-wet*.8)+vec2(crack*.6);
  vec3 N=normalize(vec3(rough.x*.12,1.,rough.y*.12));
  float facing=clamp(E.y,0.,1.), fres=.045+.72*pow(1.-facing,3.6);
  vec3 refl;
  if(uMirrorOn>.5){
    vec2 uv=gl_FragCoord.xy/uRes+rough*vec2(.012,.030)*clamp(16./dist,.25,1.);
    float spread=mix(.052,.008,wet)*clamp(24./dist,.3,1.), jitter=hash(gl_FragCoord.xy)-.5;
    refl=vec3(0.); float sum=0.;
    for(int i=-3;i<=3;i++){ float w=1.-abs(float(i))*.22;
      refl+=mirrorAt(uv+vec2(0.,(float(i)+jitter*.7)*spread*.34))*w; sum+=w; }
    refl/=sum;
  } else refl=envColor(reflect(-E,N))*.45;
  col+=refl*fres*(.30+.70*wet)*(1.-crack*.4);
  // soft shadow darkens the reflection too
  col*=.72+.28*sh;
  return col;
}
void main(){
  float kind=floor(vMat.w+.5);
  if(uMirror>.5&&vW.y<-.02) discard;
  vec3 N=normalize(vN), E=normalize(uEye-vW);
  if(kind==4.){ o=pack(haze(floorColor()),1.); return; }
  if(kind==7.){
    // a shaft of light: brightest at its core and near the lamp
    float core=pow(abs(dot(N,E)),2.2);
    float along=pow(clamp(1.-vUv.y,0.,1.),1.5)*smoothstep(0.,.04,vUv.y);
    float dust=.75+.25*noise(vec2(vUv.x*14.,vUv.y*7.-uTime*.35));
    o=pack(toLin(vCol)*vMat.z*uGlow,core*along*dust*uAlpha); return;
  }
  if(kind==6.){
    // the blur of a spinning rotor
    vec2 d=vUv*2.-1.; float r=length(d), a=atan(d.y,d.x);
    if(r>1.) discard;
    float streak=.55+.45*pow(abs(sin(a*1.5+uTime*47.)),3.);
    float alpha=(smoothstep(.12,.4,r)*.20*streak+smoothstep(.80,.93,r)*smoothstep(1.,.93,r)*.55)*uAlpha;
    o=pack(toLin(vCol)*(1.+vMat.z),alpha); return;
  }
  if(dot(N,E)<0.) N=-N;
  vec2 uv=vUv;
  if(kind==3.) uv.x+=uTime*.018;                       // moving light boards
  if(kind==2.){ vec2 cell=floor(uv*vec2(20.,4.)); float h=hash(cell);
    uv.y+=max(0.,sin(uTime*(3.+h*5.)+h*30.))*step(.45,h)*.012; }
  vec4 tex=texture(uTex,uv);
  if(tex.a<.5) discard;
  vec3 base=vCol*tex.rgb*uTint;
  vec3 albedo=toLin(base);
  if(kind==2.){
    // spectators lit by the arena, with waving light sticks and camera flashes
    vec2 cell=floor(vUv*vec2(60.,4.));
    float h=hash(cell+31.), beat=hash(cell+floor(uTime*3.+h*9.));
    vec3 tone=mix(vec3(.22,.30,1.05),vec3(.95,.22,.80),noise(vec2(vW.x*.045,vW.z*.045)));
    vec3 c=albedo*tone*(.34+.46*smoothstep(0.,.8,fract(uv.y*4.)))+albedo*.04+vec3(.004,.002,.016);
    vec2 q=fract(vUv*vec2(60.,4.))-vec2(.5,.62+.10*sin(uTime*4.+h*20.));
    float dot_=smoothstep(.19,.05,length(q*vec2(1.,1.6)));
    if(h>.86) c+=mix(vec3(.2,1.4,2.6),vec3(2.6,.5,1.6),step(.93,h))*dot_;
    if(beat>.9935) c+=vec3(4.,4.2,5.)*dot_;
    o=pack(haze(c),1.); return;
  }
  if(kind==3.||kind==5.){
    // self-lit: neon tubes, lamps and light boards
    vec3 c=albedo*(vMat.z*uGlow+(kind==3.?0.:.35));
    if(kind==3.) c*=.88+.12*sin(gl_FragCoord.y*1.7);
    o=pack(mix(c,haze(c),.55),1.); return;
  }
  float sh=shadow(), ndl=max(dot(N,KEYDIR),0.);
  vec3 amb=mix(vec3(.075,.040,.20),vec3(.13,.16,.42),N.y*.5+.5);
  vec3 col=albedo*(amb+vec3(.92,.95,1.18)*ndl*sh);
  // coloured fill from both sides of the arena
  col+=albedo*(vec3(.10,.45,1.0)*max(dot(N,normalize(vec3(-.2,.15,-1.))),0.)+vec3(.85,.12,.60)*max(dot(N,normalize(vec3(.3,.15,1.))),0.))*.34;
  col+=albedo*lamps(vW,N,.3)*.55;
  vec3 H=normalize(KEYDIR+E);
  col+=vec3(.9,.95,1.1)*pow(max(dot(N,H),0.),vMat.y)*vMat.x*sh*1.5;
  float fres=pow(1.-clamp(dot(N,E),0.,1.),4.);
  vec3 R=reflect(-E,N);
  if(kind==1.){
    // glossy paint
    col+=envColor(R)*(.06+.70*fres)+albedo*.05;
    col+=vec3(1.,.97,.95)*pow(max(dot(N,H),0.),140.)*sh*1.8;
  } else if(vMat.x>.1){
    col=mix(col,envColor(R),clamp(vMat.x*(.12+.75*fres),0.,1.));
  }
  col+=toLin(base)*vMat.z*uGlow;
  o=pack(haze(col),uAlpha);
}`;

const QUAD_VS = `#version 300 es
out vec2 vUv; void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vUv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;

// the dark hall above the stands: haze, glowing lamps and the roof structure
const SKY_FS = `#version 300 es
${COMMON}
in vec2 vUv; uniform mat4 uInv; uniform float uTime; out vec4 o;
void main(){
  vec4 a=uInv*vec4(vUv*2.-1.,-1.,1.), b=uInv*vec4(vUv*2.-1.,1.,1.);
  vec3 d=normalize(b.xyz/b.w-a.xyz/a.w);
  float h=clamp(d.y,0.,1.), ang=atan(d.z,d.x);
  vec3 c=mix(vec3(.030,.016,.165),vec3(.002,.002,.022),smoothstep(0.,.50,h));
  c+=mix(vec3(.00,.05,.20),vec3(.14,.00,.12),.5+.5*sin(ang*2.+1.3))*(1.-smoothstep(0.,.4,h))*fbm(vec2(ang*3.,h*7.-uTime*.02))*.85;
  vec2 p=d.xz/(h+.22);
  vec2 g=abs(fract(p*vec2(1.5,1.5))-.5);
  float beam=smoothstep(.465,.49,max(g.x,g.y))*smoothstep(.12,.45,h);
  c*=1.-beam*.5; c+=vec3(.015,.012,.06)*beam;
  vec2 cell=floor(p*4.5), f=fract(p*4.5)-.5;
  float lamp=step(.90,hash(cell))*smoothstep(.16,.0,length(f))*smoothstep(.08,.3,h);
  c+=mix(vec3(.5,.8,1.8),vec3(1.8,.7,1.4),step(.96,hash(cell+3.)))*lamp*1.3;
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
precision highp float; in vec2 vUv; uniform sampler2D uTex,uB1,uB2,uB3; uniform float uBlur; out vec4 o;
void main(){
  vec3 c=texture(uTex,vUv).rgb*2.;
  vec2 dir=vUv-vec2(.5,.56); float amt=uBlur*smoothstep(.16,.62,length(dir));
  if(amt>.001){ vec3 a=c; for(int i=1;i<7;i++) a+=texture(uTex,vUv-dir*amt*float(i)/6.).rgb*2.; c=a/7.; }
  c+=texture(uB1,vUv).rgb*2.*.62+texture(uB2,vUv).rgb*2.*.62+texture(uB3,vUv).rgb*2.*.55;
  // very bright neon turns towards white at its core and rolls off softly
  float peak=max(c.r,max(c.g,c.b));
  c+=vec3(max(peak-1.45,0.)*.22);
  c=mix(c,vec3(.80)+(1.-exp(-max(c-.80,0.)/.30))*.20,step(.80,c));
  float l=dot(c,vec3(.299,.587,.114));
  c=mix(vec3(l),c,1.18);
  c=mix(c,c*c*(3.-2.*c),.38);
  vec2 q=vUv-.5; c*=1.-dot(q,q)*.34;
  o=vec4(c+(fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5)-.5)/255.,1.);
}`;

// light trails and floor streaks: ribbons that fade across their width
const TRAIL_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec4 aCol; layout(location=2) in float aSide;
uniform mat4 uVP; out vec4 vCol; out float vSide; out float vY;
void main(){vCol=aCol;vSide=aSide;vY=aPos.y;gl_Position=uVP*vec4(aPos,1.);}`;
const TRAIL_FS = `#version 300 es
precision highp float; in vec4 vCol; in float vSide; in float vY; uniform float uMirror; out vec4 o;
void main(){
  if(uMirror>.5&&vY<.06) discard;
  float s=clamp(1.-vSide*vSide,0.,1.), core=pow(s,5.);
  vec3 c=vCol.rgb*(1.+core*.8)+vec3(core*.16);
  o=vec4(sqrt(c)*.5,vCol.a*(s*s*.75+core*.25));
}`;

const GLOW_VS = `#version 300 es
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
const GLOW_FS = `#version 300 es
precision highp float; in vec2 vC; in vec4 vCol; in float vShape; out vec4 o;
void main(){
  float a=vCol.a, r=length(vC);
  if(vShape<.5) a*=pow(max(1.-r,0.),2.2);
  else if(vShape>1.5){ float st=max(0.,1.-abs(vC.y)*11.)*max(0.,1.-abs(vC.x)); a*=st+pow(max(1.-r,0.),3.)*.8; }   // lens streak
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
    const fs=FS.replace(/KEYDIR/g,`vec3(${KEY.map(x=>x.toFixed(5)).join(',')})`);
    this.main=this.program(VS,fs);
    this.depth=this.program(VS,`#version 300 es\nprecision highp float; void main(){}`);
    this.sky=this.program(QUAD_VS,SKY_FS);
    this.blur=this.program(QUAD_VS,BLUR_FS);
    this.post=this.program(QUAD_VS,POST_FS);
    this.emptyVao=gl.createVertexArray();
    this.trail=this.program(TRAIL_VS,TRAIL_FS);
    this.trailStream=this.stream([3,4,1]);
    this.glow=this.program(GLOW_VS,GLOW_FS);
    this.glowStream=this.stream([3,2,4,3]);
    this.white=this.texture(Textures.white());
    this.shadowMap=this.makeShadow(this.quality.shadow);
    this.lightView=M.lookAt(V.mul(KEY,60),[0,0,0]);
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
  // a vertex buffer that is refilled every frame
  stream(sizes){
    const gl=this.gl,vao=gl.createVertexArray();gl.bindVertexArray(vao);
    const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);
    const stride=sizes.reduce((a,b)=>a+b)*4;
    let off=0;sizes.forEach((n,i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,stride,off);off+=n*4;});
    gl.bindVertexArray(null);
    return {vao,buf,size:0,floats:stride/4};
  }
  fill(s,data,verts){
    const gl=this.gl;gl.bindVertexArray(s.vao);gl.bindBuffer(gl.ARRAY_BUFFER,s.buf);
    if(s.size!==data.byteLength){s.size=data.byteLength;gl.bufferData(gl.ARRAY_BUFFER,s.size,gl.DYNAMIC_DRAW);}
    gl.bufferSubData(gl.ARRAY_BUFFER,0,data,0,verts*s.floats);
  }
  texture(img){
    const gl=this.gl,t=gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);
    const a=gl.getExtension('EXT_texture_filter_anisotropic');
    if(a) gl.texParameterf(gl.TEXTURE_2D,a.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,gl.getParameter(a.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    return t;
  }
  mesh(b){
    const gl=this.gl,vao=gl.createVertexArray();gl.bindVertexArray(vao);
    const vb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(b.v),gl.STATIC_DRAW);
    const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(b.i),gl.STATIC_DRAW);
    let off=0;[3,3,2,3,4].forEach((n,i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,60,off);off+=n*4;});
    gl.bindVertexArray(null);
    // bounding sphere for culling
    const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];
    for(let i=0;i<b.v.length;i+=15)for(let k=0;k<3;k++){const v=b.v[i+k];if(v<lo[k])lo[k]=v;if(v>hi[k])hi[k]=v;}
    const center=lo.map((v,k)=>(v+hi[k])/2),radius=Math.hypot(...hi.map((v,k)=>v-lo[k]))/2+.4;
    return {vao,count:b.i.length,center,radius};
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
      a1:this.target(...q(2)),b1:this.target(...q(2)),a2:this.target(...q(3)),b2:this.target(...q(3)),a3:this.target(...q(4)),b3:this.target(...q(4))};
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
      this.stats.draws++;this.stats.triangles+=it.mesh.count/3;
      gl.uniformMatrix4fv(prog.u.uModel,false,it.model||IDENTITY);
      if(prog===this.main){
        gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,it.tex||this.white);
        gl.uniform1f(prog.u.uGlow,it.glow??1);gl.uniform1f(prog.u.uTint,it.tint??1);gl.uniform1f(prog.u.uAlpha,it.alpha??1);
      }
      gl.bindVertexArray(it.mesh.vao);gl.drawElements(gl.TRIANGLES,it.mesh.count,gl.UNSIGNED_INT,0);
    }
  }
  // keep the shadow box centred on the action, snapped to whole texels to avoid shimmer
  fitShadow(focus){
    const R=20, p=M.point(this.lightView,focus), t=R*2/this.shadowMap.size, x=Math.round(p[0]/t)*t, y=Math.round(p[1]/t)*t, d=-p[2];
    this.lightVP=M.mul(M.ortho(x-R,x+R,y-R,y+R,d-60,d+70),this.lightView);
  }
  fullscreen(){this.gl.bindVertexArray(this.emptyVao);this.gl.drawArrays(this.gl.TRIANGLES,0,3);}
  // a picture of a few objects on a clear background, returned as an image address
  portrait(items,cam,w,h,lamps,lampColors){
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
    gl.uniform1f(m.u.uTime,0);gl.uniform1f(m.u.uShadowTexel,1/this.shadowMap.size);
    gl.uniform1f(m.u.uMirror,0);gl.uniform1f(m.u.uMirrorOn,0);gl.uniform2f(m.u.uRes,w,h);
    gl.uniform4fv(m.u['uLamp[0]'],lamps||new Float32Array(LAMPS*4));gl.uniform3fv(m.u['uLampCol[0]'],lampColors||new Float32Array(LAMPS*3));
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
  // fx: {lamps:Float32Array(LAMPS*4), lampColors:Float32Array(LAMPS*3), trails:{data,count}, glows:{data,count}, blur}
  render(items,cam,time,fx={}){
    this.resize();this.stats.draws=this.stats.triangles=0;
    const gl=this.gl,T=this.targets,w=this.canvas.width,h=this.canvas.height;
    const aspect=w/h, ref=1672/941;
    let fov=cam.fov;
    if(aspect<ref) fov=2*Math.atan(Math.tan(fov/2)*ref/aspect);
    const proj=M.perspective(fov,aspect,.3,900,cam.shift||0), view=M.lookAt(cam.eye,cam.at), vp=M.mul(proj,view);
    this.viewProj=vp;
    this.fitShadow(cam.focus||[0,0,0]);
    if(fx.trails&&fx.trails.count) this.fill(this.trailStream,fx.trails.data,fx.trails.count);
    if(fx.glows&&fx.glows.count) this.fill(this.glowStream,fx.glows.data,fx.glows.count*6);
    // 1. shadows
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.shadowMap.fb);gl.viewport(0,0,this.shadowMap.size,this.shadowMap.size);
    gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.depth.p);gl.uniformMatrix4fv(this.depth.u.uVP,false,this.lightVP);
    gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.5,3);
    if(this.quality.shadows) this.drawList(this.depth,items,i=>i.cast,frustum(this.lightVP));
    gl.disable(gl.POLYGON_OFFSET_FILL);
    const m=this.main;
    // everything for one viewpoint: solid things first, then see-through and glowing ones
    const scene=(vpm,viewM,eye,mirror,reach)=>{
      const sk=this.sky;gl.useProgram(sk.p);gl.depthMask(false);gl.disable(gl.DEPTH_TEST);
      gl.uniformMatrix4fv(sk.u.uInv,false,invert(vpm));gl.uniform1f(sk.u.uTime,time);this.fullscreen();
      gl.depthMask(true);gl.enable(gl.DEPTH_TEST);
      gl.useProgram(m.p);
      gl.uniformMatrix4fv(m.u.uVP,false,vpm);gl.uniformMatrix4fv(m.u.uLightVP,false,this.lightVP);
      gl.uniform3fv(m.u.uEye,eye);gl.uniform1f(m.u.uTime,time);
      gl.uniform1f(m.u.uShadowTexel,1/this.shadowMap.size);
      gl.uniform1f(m.u.uMirror,mirror?1:0);gl.uniform1f(m.u.uMirrorOn,this.quality.mirror?1:0);
      gl.uniform2f(m.u.uRes,w,h);
      if(fx.lamps){gl.uniform4fv(m.u['uLamp[0]'],fx.lamps);gl.uniform3fv(m.u['uLampCol[0]'],fx.lampColors);}
      gl.uniform1i(m.u.uTex,0);gl.uniform1i(m.u.uShadow,1);gl.uniform1i(m.u.uRefl,2);
      gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.shadowMap.t);
      gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,mirror?this.white:T.mirror.tex);
      const planes=frustum(vpm),skip=i=>mirror&&(i.floor||i.dull);
      this.drawList(m,items,i=>!i.blend&&!i.add&&!skip(i),planes,eye,reach);
      gl.enable(gl.BLEND);gl.depthMask(false);
      gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
      this.drawList(m,items,i=>i.blend&&!skip(i),planes,eye,reach);
      gl.blendFunc(gl.SRC_ALPHA,gl.ONE);
      this.drawList(m,items,i=>i.add&&!skip(i),planes,eye,reach);
      if(fx.trails&&fx.trails.count){const p=this.trail;gl.useProgram(p.p);gl.uniformMatrix4fv(p.u.uVP,false,vpm);gl.uniform1f(p.u.uMirror,mirror?1:0);
        gl.bindVertexArray(this.trailStream.vao);gl.drawArrays(gl.TRIANGLES,0,fx.trails.count);}
      if(fx.glows&&fx.glows.count){const p=this.glow;gl.useProgram(p.p);gl.uniformMatrix4fv(p.u.uProj,false,proj);gl.uniformMatrix4fv(p.u.uView,false,viewM);
        gl.bindVertexArray(this.glowStream.vao);gl.drawArrays(gl.TRIANGLES,0,fx.glows.count*6);}
      gl.depthMask(true);gl.disable(gl.BLEND);
    };
    // 2. the arena upside down, for the reflections in the floor
    if(this.quality.mirror){
      const flip=M.scale(1,-1,1),eye=[cam.eye[0],-cam.eye[1],cam.eye[2]];
      gl.bindFramebuffer(gl.FRAMEBUFFER,T.mirror.fb);gl.viewport(0,0,T.mirror.w,T.mirror.h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      scene(M.mul(vp,flip),M.mul(view,flip),eye,true,230);
    }
    // 3. main view
    gl.bindFramebuffer(gl.FRAMEBUFFER,T.scene.ms);gl.viewport(0,0,w,h);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    scene(vp,view,cam.eye,false);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,T.scene.ms);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,T.scene.fb);
    gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
    // 4. bloom
    gl.disable(gl.DEPTH_TEST);gl.useProgram(this.blur.p);gl.uniform1i(this.blur.u.uTex,0);gl.activeTexture(gl.TEXTURE0);
    const pass=(src,dst,x,y,cut)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,dst.fb);gl.viewport(0,0,dst.w,dst.h);gl.bindTexture(gl.TEXTURE_2D,src.tex);
      gl.uniform2f(this.blur.u.uStep,x,y);gl.uniform1f(this.blur.u.uCut,cut);this.fullscreen();};
    pass(T.scene,T.a1,1.5/T.a1.w,0,.86);pass(T.a1,T.b1,0,1.2/T.a1.h,0);
    pass(T.b1,T.a2,1.6/T.a2.w,0,0);pass(T.a2,T.b2,0,1.6/T.a2.h,0);
    pass(T.b2,T.a3,2.0/T.a3.w,0,0);pass(T.a3,T.b3,0,2.0/T.a3.h,0);
    // 5. final image
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);gl.useProgram(this.post.p);
    [T.scene,T.b1,T.b2,T.b3].forEach((t,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t.tex);});
    gl.uniform1i(this.post.u.uTex,0);gl.uniform1i(this.post.u.uB1,1);gl.uniform1i(this.post.u.uB2,2);gl.uniform1i(this.post.u.uB3,3);gl.uniform1f(this.post.u.uBlur,fx.blur||0);this.fullscreen();
    for(let i=3;i>0;i--){gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,null);}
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
