// WebGL2 renderer: sun shadows, glossy reflections, wet road mirror, bloom.
const SUN = (()=>{const v=[-0.45,0.78,0.43],l=Math.hypot(...v);return v.map(x=>x/l)})();

const COMMON = `
precision highp float;
vec3 toLin(vec3 c){return c*c;}
vec3 skyColor(vec3 d){
  float h=clamp(d.y,0.,1.);
  vec3 c=mix(vec3(.38,.68,.98),vec3(.012,.19,.74),pow(clamp(h*2.4,0.,1.),.7));
  c=mix(c,vec3(.006,.055,.42),smoothstep(.40,1.,h));
  return c;
}`;

const VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in vec2 aUv;
layout(location=3) in vec3 aCol; layout(location=4) in vec4 aMat;
uniform mat4 uVP,uModel,uLightVP; uniform float uTime;
out vec3 vW,vN,vL,vCol; out vec2 vUv; out vec4 vMat,vShadow;
void main(){
  vec3 p=aPos;
  if(aMat.w>2.5&&aMat.w<3.5){ float a=aUv.x; p.z+=sin(uTime*7.+a*7.+aPos.x*3.)*.34*a; p.y+=sin(uTime*5.+a*5.+aPos.z)*.10*a; }
  vec4 w=uModel*vec4(p,1.);
  vW=w.xyz; vN=mat3(uModel)*aNrm; vL=aPos; vUv=aUv; vCol=aCol; vMat=aMat;
  vShadow=uLightVP*vec4(w.xyz+normalize(vN)*.03,1.);
  gl_Position=uVP*w;
}`;

const FS = `#version 300 es
${COMMON}
precision highp sampler2DShadow;
in vec3 vW,vN,vL,vCol; in vec2 vUv; in vec4 vMat,vShadow;
uniform sampler2D uTex,uRefl; uniform sampler2DShadow uShadow;
uniform vec3 uEye,uStripe; uniform float uTime,uStripeOn,uGlow,uMirror,uWet,uShadowTexel; uniform vec2 uRes; uniform float uFog,uTint;
out vec4 o;
float hash(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float shadow(){
  vec3 s=vShadow.xyz/vShadow.w*.5+.5;
  if(s.x<0.||s.x>1.||s.y<0.||s.y>1.||s.z>1.) return 1.;
  float a=0.; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++) a+=texture(uShadow,vec3(s.xy+vec2(x,y)*uShadowTexel*1.4,s.z-.0012));
  return a/9.;
}
vec3 envColor(vec3 r){
  if(r.y<0.) return mix(vec3(.10,.09,.13),vec3(.02,.018,.03),clamp(-r.y*3.,0.,1.));
  vec3 c=skyColor(r);
  c+=vec3(1.4,1.35,1.25)*smoothstep(.055,.0,abs(r.y-.20))*(.45+.55*smoothstep(.3,.8,noise(r.xz*5.)));
  c+=vec3(.9)*smoothstep(.07,0.,abs(r.y-.62))*.6;
  c=mix(vec3(.20,.13,.26),c,smoothstep(.02,.15,r.y));
  return c;
}
void main(){
  float kind=floor(vMat.w+.5);
  if(uMirror>.5&&vW.y<.02) discard;
  vec3 N=normalize(vN), E=normalize(uEye-vW);
  if(dot(N,E)<0.&&kind!=1.) N=-N;
  vec2 uv=vUv;
  if(kind==2.){ vec2 cell=floor(uv*vec2(48.,16.)); float h=hash(cell);
    uv.y+=max(0.,sin(uTime*(3.+h*5.)+h*30.))*step(.35,h)*.011; }
  vec4 tex=texture(uTex,uv);
  if(kind==6.){ o=vec4(0.,0.,0.,tex.a*.78); return; }
  vec3 base=vCol*tex.rgb;
  if(kind==1.&&uStripeOn>.5){
    float ax=abs(vL.x);
    float s=smoothstep(.095,.105,ax)*(1.-smoothstep(.315,.325,ax));
    if(vL.y>.72) base=mix(base,uStripe,s);
  }
  base*=uTint;
  vec3 albedo=toLin(base);
  float sh=shadow(), ndl=max(dot(N,SUNDIR),0.);
  vec3 amb=mix(vec3(.20,.14,.23),vec3(.40,.50,.78),N.y*.5+.5);
  vec3 col=albedo*(amb+vec3(1.18,1.05,.88)*ndl*sh);
  vec3 H=normalize(SUNDIR+E);
  col+=vec3(1.,.93,.8)*pow(max(dot(N,H),0.),vMat.y)*vMat.x*sh*(kind==1.?5.:1.2);
  float fres=pow(1.-clamp(dot(N,E),0.,1.),4.);
  vec3 R=reflect(-E,N);
  if(kind==1.){
    col*=.80+.30*clamp(N.y+.4,0.,1.);
    col+=envColor(R)*(.055+.55*fres);
    col+=albedo*pow(max(dot(N,normalize(vec3(.6,.35,.7))),0.),3.)*.35;
  } else if(kind!=4.&&vMat.x>.1){
    col=mix(col,envColor(R),clamp(vMat.x*(.12+.8*fres),0.,1.));
  }
  col+=toLin(base)*vMat.z*uGlow;
  if(kind==2.) col=toLin(base)*(.62+.22*sh)+vec3(.012,.012,.03);
  float alpha=1.;
  if(kind==4.){
    float n1=noise(vW.xz*.23), n2=noise(vW.xz*.9);
    float wet=clamp(smoothstep(.30,.78,n1*.75+n2*.25)*uWet,0.,1.);
    col*=1.-.30*wet;
    vec2 d=vec2(noise(vW.xz*5.)-.5, noise(vW.xz*5.+17.)-.5);
    vec2 suv=gl_FragCoord.xy/uRes+d*vec2(.007,.014);
    vec3 refl=vec3(0.); float tot=0.;
    for(int i=-3;i<=3;i++){float w=4.-abs(float(i));refl+=texture(uRefl,suv+vec2(0.,float(i)*.0065*(1.-wet*.7))).rgb*w;tot+=w;}
    refl=refl/tot*2.; refl*=refl;
    float f=.07+.75*pow(1.-clamp(E.y,0.,1.),3.5);
    col=mix(col,refl,clamp(f*(.18+.72*wet),0.,.76));
  }
  if(kind!=5.){
    float dist=length(vW-uEye);
    float fog=1.-exp(-max(dist-90.,0.)*.0015);
    col=mix(col,vec3(.36,.52,.85),clamp(fog,0.,.74)*uFog);
  }
  o=vec4(sqrt(max(col,0.))*.5,alpha);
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
  float f=fbm(p*1.15), cl=smoothstep(.50,.76,f)*smoothstep(.0,.1,d.y);
  vec3 cc=mix(vec3(.50,.60,.90),vec3(1.05,1.0,.98),smoothstep(.52,.85,fbm(p*1.15+vec2(-.12,.16))));
  c=mix(c,cc,cl*.95);
  c+=vec3(1.,.75,.55)*pow(1.-clamp(abs(d.y)*5.,0.,1.),2.)*.17;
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
  c=mix(vec3(l),c,1.14);
  c=mix(c,c*c*(3.-2.*c),.18);
  vec2 q=vUv-.5; c*=1.-dot(q,q)*.30;
  o=vec4(c,1.);
}`;

const PART_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec2 aCorner; layout(location=2) in vec4 aCol; layout(location=3) in vec3 aExtra;
uniform mat4 uProj,uView; out vec2 vC; out vec4 vCol; out float vShape;
void main(){
  float c=cos(aExtra.y), s=sin(aExtra.y);
  vec2 k=aCorner; if(aExtra.z>.5) k.y*=.55*abs(cos(aExtra.y*2.3))+.08;
  vec2 q=mat2(c,s,-s,c)*k*aExtra.x;
  vec4 p=uView*vec4(aPos,1.); p.xy+=q;
  vC=aCorner; vCol=aCol; vShape=aExtra.z; gl_Position=uProj*p;
}`;
const PART_FS = `#version 300 es
precision highp float; in vec2 vC; in vec4 vCol; in float vShape; out vec4 o;
void main(){
  float a=vCol.a;
  if(vShape<.5){ float r=length(vC); float lumpy=.85+.15*sin(vC.x*7.)*sin(vC.y*6.); a*=smoothstep(1.,.05,r)*lumpy; }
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
  {scale:.66, mirror:false,mirrorShift:2, shadows:true},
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
      this.stats.draws++;this.stats.triangles+=it.mesh.count/3;
      gl.uniformMatrix4fv(prog.u.uModel,false,it.model||IDENTITY);
      if(prog===this.main){
        gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,it.tex||this.white);
        gl.uniform1f(prog.u.uStripeOn,it.stripe?1:0);
        if(it.stripe) gl.uniform3fv(prog.u.uStripe,it.stripe);
        gl.uniform1f(prog.u.uGlow,it.glow??1);gl.uniform1f(prog.u.uTint,it.tint??1);
      }
      gl.bindVertexArray(it.mesh.vao);gl.drawElements(gl.TRIANGLES,it.mesh.count,gl.UNSIGNED_INT,0);
    }
  }
  // keep the sun shadow box centred on the action, snapped to whole texels to avoid shimmer
  fitShadow(focus){
    const p=M.point(this.lightView,focus), t=60/this.shadowMap.size, x=Math.round(p[0]/t)*t, y=Math.round(p[1]/t)*t, d=-p[2];
    this.lightVP=M.mul(M.ortho(x-30,x+30,y-30,y+30,d-70,d+80),this.lightView);
  }
  fullscreen(){this.gl.bindVertexArray(this.emptyVao);this.gl.drawArrays(this.gl.TRIANGLES,0,3);}
  render(items,cam,time,fx={}){
    this.resize();this.stats.draws=this.stats.triangles=0;
    const gl=this.gl,T=this.targets,w=this.canvas.width,h=this.canvas.height;
    const aspect=w/h, ref=1672/941;
    let fov=cam.fov;
    if(aspect<ref) fov=2*Math.atan(Math.tan(fov/2)*ref/aspect);
    const proj=M.perspective(fov,aspect,.3,1600,cam.shift||0), view=M.lookAt(cam.eye,cam.at), vp=M.mul(proj,view);
    if(this.quality.shadows||fx.studio) this.fitShadow(cam.focus||[0,0,-12]);
    // 1. shadows
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.shadowMap.fb);gl.viewport(0,0,this.shadowMap.size,this.shadowMap.size);
    gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.depth.p);gl.uniformMatrix4fv(this.depth.u.uVP,false,this.lightVP);gl.uniform1f(this.depth.u.uTime,time);
    gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.5,3);
    if(this.quality.shadows) this.drawList(this.depth,items,i=>i.cast,frustum(this.lightVP));
    gl.disable(gl.POLYGON_OFFSET_FILL);
    const m=this.main;
    const scenePass=(vpm,eye,mirror,filter,reach)=>{
      if(!fx.studio){const s=this.sky;gl.useProgram(s.p);gl.depthMask(false);gl.disable(gl.DEPTH_TEST);
      gl.uniformMatrix4fv(s.u.uInv,false,invert(vpm));gl.uniform1f(s.u.uTime,time);this.fullscreen();}
      gl.depthMask(true);gl.enable(gl.DEPTH_TEST);
      gl.useProgram(m.p);
      gl.uniformMatrix4fv(m.u.uVP,false,vpm);gl.uniformMatrix4fv(m.u.uLightVP,false,this.lightVP);
      gl.uniform3fv(m.u.uEye,eye);gl.uniform1f(m.u.uTime,time);gl.uniform1f(m.u.uMirror,mirror?1:0);
      gl.uniform1f(m.u.uWet,this.quality.mirror?1:0);gl.uniform1f(m.u.uShadowTexel,1/this.shadowMap.size);
      gl.uniform2f(m.u.uRes,w,h);gl.uniform1f(m.u.uFog,cam.eye[1]>60?.05:1);
      gl.uniform1i(m.u.uTex,0);gl.uniform1i(m.u.uShadow,1);gl.uniform1i(m.u.uRefl,2);
      gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.shadowMap.t);
      gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,mirror?this.white:T.mirror.tex);
      this.drawList(m,items,filter,frustum(vpm),eye,reach);
    };
    // 2. mirror image for the wet road
    if(this.quality.mirror&&!fx.studio){
      gl.bindFramebuffer(gl.FRAMEBUFFER,T.mirror.fb);gl.viewport(0,0,T.mirror.w,T.mirror.h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      // distant objects hardly show in the reflection, so they are skipped there
      scenePass(M.mul(vp,M.scale(1,-1,1)),[cam.eye[0],-cam.eye[1],cam.eye[2]],true,i=>!i.road&&!i.blend,cam.eye[1]>20?0:170);
    }
    // 3. main view
    gl.bindFramebuffer(gl.FRAMEBUFFER,T.scene.ms);gl.viewport(0,0,w,h);
    if(fx.studio) gl.clearColor(...fx.studio.map(v=>v*.5),1);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.clearColor(0,0,0,0);
    scenePass(vp,cam.eye,false,i=>!i.blend);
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
